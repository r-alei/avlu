use axum::{
    body::Body,
    extract::{Path, Query, Request, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
};
use libsql::params;
use serde::Deserialize;
use serde_json::{Value, json};

use crate::{
    AppError, AppResult, AppState, branch_context, db, hash, header, is_hex, json_response, now,
    random_token, read_json,
};

#[derive(Deserialize)]
pub struct ContextQuery {
    qr: Option<String>,
    #[serde(rename = "branchId")]
    branch_id: Option<String>,
}

pub(crate) async fn qr_context(
    state: &AppState,
    code: &str,
    branch_id: Option<&str>,
) -> AppResult<Value> {
    if !is_hex(code, 32) {
        return Err(AppError::new(404, "QR bağlantısı geçersiz."));
    }
    let row = {
        let connection = state.db.lock().await;
        db::first(
            &connection,
            "SELECT cafe_id,table_number FROM qr_links WHERE code=?",
            vec![json!(code)],
        )
        .await?
        .ok_or_else(|| AppError::new(404, "QR bağlantısı geçersiz."))?
    };
    let id = row["cafe_id"].as_str().unwrap_or("");
    if branch_id.is_some_and(|branch| !branch.is_empty() && branch != id) {
        return Err(AppError::new(400, "QR ve şube eşleşmiyor."));
    }
    Ok(
        json!({"cafe": branch_context(State(state.clone()), id).await?, "tableNumber": row["table_number"]}),
    )
}

pub async fn context(
    State(state): State<AppState>,
    Query(query): Query<ContextQuery>,
) -> AppResult<Response> {
    Ok(json_response(
        qr_context(
            &state,
            query.qr.as_deref().unwrap_or(""),
            query.branch_id.as_deref(),
        )
        .await?,
        StatusCode::OK,
    ))
}

fn matches(previous: &Value, expected: &Value) -> AppResult<()> {
    if ["cafe_id", "message", "category", "table_number"]
        .iter()
        .any(|key| previous[key] != expected[key])
    {
        return Err(AppError::new(
            409,
            "Bu gönderim anahtarı daha önce kullanıldı. Takip bağlantınızı açın veya yeni bildirim başlatın.",
        ));
    }
    Ok(())
}

fn client_ip(headers: &HeaderMap, trusted: bool) -> &str {
    if !trusted {
        return "unavailable";
    }
    ["x-real-ip", "cf-connecting-ip", "x-forwarded-for"]
        .into_iter()
        .find_map(|key| {
            header(headers, key)
                .map(|value| value.split(',').next().unwrap_or("").trim())
                .filter(|value| !value.is_empty())
        })
        .unwrap_or("unavailable")
}

pub async fn submit(State(state): State<AppState>, request: Request) -> AppResult<Response> {
    let ip = client_ip(request.headers(), state.config.trust_proxy).to_owned();
    let body = read_json(request, &state.config).await?;
    let message = body["message"].as_str().unwrap_or("").trim();
    if message.is_empty() || message.encode_utf16().count() > 500 {
        return Err(AppError::new(
            400,
            "Lütfen 1–500 karakterlik bir mesaj yazın.",
        ));
    }
    let category = body["category"].as_str().unwrap_or("");
    if !["Genel", "Hizmet", "Sipariş", "Temizlik", "Ortam"].contains(&category) {
        return Err(AppError::new(400, "Geçerli bir konu seçin."));
    }
    let token = body["token"].as_str().unwrap_or("");
    if !is_hex(token, 64) {
        return Err(AppError::new(
            400,
            "Takip bağlantısı oluşturulamadı. Sayfayı yenileyin.",
        ));
    }
    if body.get("website").is_some_and(|value| match value {
        Value::Null => false,
        Value::Bool(b) => *b,
        Value::String(s) => !s.is_empty(),
        Value::Number(n) => n.as_f64() != Some(0.0),
        _ => true,
    }) {
        return Err(AppError::new(400, "Bildirim gönderilemedi."));
    }
    let share_table = body["shareTable"]
        .as_bool()
        .ok_or_else(|| AppError::new(400, "Masa tercihinizi kontrol edin."))?;
    if body
        .get("branchId")
        .is_some_and(|value| value.as_str().is_none_or(str::is_empty))
    {
        return Err(AppError::new(400, "Şube bilgisi geçersiz."));
    }
    let context = qr_context(
        &state,
        body["qrCode"].as_str().unwrap_or(""),
        body["branchId"].as_str(),
    )
    .await?;
    let cafe_id = context["cafe"]["id"].as_str().unwrap_or("");
    let table = if share_table {
        context["tableNumber"].as_i64()
    } else {
        None
    };
    let expected = json!({"cafe_id": cafe_id, "message": message, "category": category, "table_number": table});
    let token_hash = hash(token);
    let connection = state.db.lock().await;
    let previous = db::first(
        &connection,
        "SELECT cafe_id,message,category,table_number FROM feedback WHERE token_hash=?",
        vec![json!(token_hash)],
    )
    .await?;
    if let Some(previous) = previous {
        matches(&previous, &expected)?;
        return Ok(json_response(json!({"ok": true}), StatusCode::OK));
    }
    let timestamp = now();
    let key = hash(&format!(
        "{}:{}:{}",
        state.config.rate_limit_salt,
        ip,
        timestamp / 600000
    ));
    let counter = db::first(&connection, "INSERT INTO rate_limits (key,hits,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET hits=hits+1 RETURNING hits", vec![json!(key), json!(timestamp + 600000)]).await?.unwrap_or(Value::Null);
    if counter["hits"].as_i64().unwrap_or(0) > if ip == "unavailable" { 50 } else { 10 } {
        return Err(AppError::new(
            429,
            "Kısa sürede çok fazla bildirim gönderildi. Biraz sonra tekrar deneyin.",
        ));
    }
    connection
        .execute("DELETE FROM rate_limits WHERE expires_at < ?", [timestamp])
        .await?;
    let created = connection.execute("INSERT OR IGNORE INTO feedback (id,cafe_id,token_hash,category,message,table_number,status,reply,created_at,updated_at) VALUES (?,?,?,?,?,?,0,'',?,?)", params![random_token(16)?, cafe_id, token_hash.clone(), category, message, table, timestamp, timestamp]).await? > 0;
    if !created {
        let previous = db::first(
            &connection,
            "SELECT cafe_id,message,category,table_number FROM feedback WHERE token_hash=?",
            vec![json!(token_hash)],
        )
        .await?
        .ok_or_else(|| AppError::new(409, "Bu gönderim anahtarı daha önce kullanıldı."))?;
        matches(&previous, &expected)?;
    }
    drop(connection);
    let premium = crate::management::is_premium(
        &state,
        context["cafe"]["organizationId"].as_str().unwrap_or(""),
    )
    .await?;
    if created && premium {
        tokio::spawn(crate::mail::notify_feedback(
            state.clone(),
            context["cafe"].clone(),
            category.to_owned(),
            message.to_owned(),
            table,
        ));
    }
    Ok(json_response(
        json!({"ok": true}),
        if created {
            StatusCode::CREATED
        } else {
            StatusCode::OK
        },
    ))
}

pub async fn tracking(State(state): State<AppState>, headers: HeaderMap) -> AppResult<Response> {
    let token = header(&headers, "x-feedback-token").unwrap_or("");
    if !is_hex(token, 64) {
        return Err(AppError::new(404, "Takip bağlantısı geçersiz."));
    }
    let mut row = {
        let connection = state.db.lock().await;
        db::first(&connection, "SELECT id,category,message,table_number AS tableNumber,status,reply,created_at AS createdAt,updated_at AS updatedAt,cafe_id FROM feedback WHERE token_hash=?", vec![json!(hash(token))]).await?.ok_or_else(|| AppError::new(404, "Bildirim bulunamadı."))?
    };
    let id = row["cafe_id"].as_str().unwrap_or("").to_owned();
    row.as_object_mut().unwrap().remove("cafe_id");
    Ok(json_response(
        json!({"item": row, "cafe": branch_context(State(state), &id).await?}),
        StatusCode::OK,
    ))
}

pub async fn logo(
    State(state): State<AppState>,
    Path(organization_id): Path<String>,
) -> AppResult<Response> {
    let connection = state.db.lock().await;
    let logo = db::first(
        &connection,
        "SELECT logo_key,logo_type FROM branding WHERE organization_id=?",
        vec![json!(organization_id)],
    )
    .await?
    .ok_or_else(|| AppError::new(404, "Logo bulunamadı."))?;
    let key = logo["logo_key"]
        .as_str()
        .ok_or_else(|| AppError::new(404, "Logo bulunamadı."))?;
    let mut file = connection
        .query(
            "SELECT body,content_type,etag FROM files WHERE key=?",
            [key],
        )
        .await?;
    let (bytes, mime, etag) = if let Some(row) = file.next().await? {
        (
            row.get::<Vec<u8>>(0)?,
            row.get::<String>(1)?,
            row.get::<String>(2)?,
        )
    } else {
        // Historical disk logos remain readable, strictly beneath uploads.
        let root = state
            .config
            .uploads_path
            .canonicalize()
            .map_err(|_| AppError::new(404, "Logo bulunamadı."))?;
        let path = root
            .join(key)
            .canonicalize()
            .map_err(|_| AppError::new(404, "Logo bulunamadı."))?;
        if !path.starts_with(&root) {
            return Err(AppError::new(404, "Logo bulunamadı."));
        }
        let bytes = std::fs::read(path).map_err(|_| AppError::new(404, "Logo bulunamadı."))?;
        let etag = format!("\"{}\"", &hex::encode(sha2::Sha256::digest(&bytes))[..32]);
        (
            bytes,
            logo["logo_type"]
                .as_str()
                .unwrap_or("application/octet-stream")
                .to_owned(),
            etag,
        )
    };
    let mime = logo["logo_type"].as_str().unwrap_or(&mime);
    Ok((
        [
            ("content-type", mime),
            ("cache-control", "public, max-age=60"),
            ("x-content-type-options", "nosniff"),
            ("content-security-policy", "default-src 'none'; sandbox"),
            ("etag", etag.as_str()),
        ],
        Body::from(bytes),
    )
        .into_response())
}

use sha2::Digest;
