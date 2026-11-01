use crate::{
    AppError, AppResult, AppState, auth, branch_context, db, hash, is_hex, json_response, now,
    random_token, read_json,
};
use axum::{
    extract::{Path, Query, Request, State},
    http::{HeaderMap, Method, StatusCode},
    response::Response,
};
use libsql::{Connection, params};
use serde_json::{Value, json};
use std::collections::HashMap;

const INVITE_TTL: i64 = 7 * 24 * 60 * 60 * 1000;
// Free-plan limits; keep in step with PLAN_LIMITS in app/lib/domain.ts.
const FREE_BRANCHES: i64 = 1;
const FREE_TABLES: i64 = 10;
const FREE_MEMBERS: i64 = 2;
const FREE_HISTORY_MS: i64 = 30 * 24 * 60 * 60 * 1000;
const UPGRADE_HINT: &str = "Premium'a geçerek bu sınırı kaldırabilirsiniz.";

// Effective plan as SQL: premium only while its optional end date is still ahead (same as planExpression in tenancy.ts).
fn plan_sql(organization: &str) -> String {
    format!(
        "CASE WHEN EXISTS (SELECT 1 FROM organization_plans p WHERE p.organization_id={organization} AND p.plan='premium' AND (p.plan_until IS NULL OR p.plan_until>CAST(strftime('%s','now') AS INTEGER)*1000)) THEN 'premium' ELSE 'free' END"
    )
}
async fn premium_on(c: &Connection, org: &str) -> AppResult<bool> {
    Ok(db::first(
        c,
        &format!("SELECT {} AS plan", plan_sql("?")),
        vec![json!(org)],
    )
    .await?
    .is_some_and(|row| row["plan"] == "premium"))
}
pub(crate) async fn is_premium(state: &AppState, org: &str) -> AppResult<bool> {
    let c = state.db.lock().await;
    premium_on(&c, org).await
}
fn plan_limit(message: String) -> AppError {
    AppError::new(403, format!("{message} {UPGRADE_HINT}"))
}
fn table_limit() -> AppError {
    plan_limit(format!(
        "Ücretsiz planda en fazla {FREE_TABLES} masa olabilir."
    ))
}
// Turkish names become ASCII addresses: "Kahve Durağı" -> "kahve-duragi".
fn slugify(value: &str) -> String {
    let mut out = String::new();
    for ch in value.chars().flat_map(|c| {
        match c {
            'İ' | 'I' | 'ı' => 'i',
            'Ç' | 'ç' => 'c',
            'Ğ' | 'ğ' => 'g',
            'Ö' | 'ö' => 'o',
            'Ş' | 'ş' => 's',
            'Ü' | 'ü' => 'u',
            other => other,
        }
        .to_lowercase()
    }) {
        if ch.is_ascii_lowercase() || ch.is_ascii_digit() {
            out.push(ch);
        } else if !out.ends_with('-') && !out.is_empty() {
            out.push('-');
        }
    }
    let mut slug: String = out.trim_end_matches('-').chars().take(40).collect();
    while slug.ends_with('-') {
        slug.pop();
    }
    slug
}
const FEEDBACK: &str = "id,category,message,table_number AS tableNumber,status,reply,created_at AS createdAt,updated_at AS updatedAt";
pub const PLATFORM_PATH: &str = "/UYiHtTKbLdTdyZbw";

fn text(body: &Value, key: &str, label: &str, max: usize) -> AppResult<String> {
    let value = body[key].as_str().unwrap_or("").trim();
    if value.is_empty() || value.encode_utf16().count() > max {
        return Err(AppError::new(
            400,
            format!("{label}: 1–{max} karakter girin."),
        ));
    }
    Ok(value.into())
}
fn slug(body: &Value, key: &str) -> AppResult<String> {
    let value = text(body, key, "Adres", 60)?.to_lowercase();
    if value.split('-').any(|part| {
        part.is_empty()
            || !part
                .bytes()
                .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit())
    }) {
        return Err(AppError::new(
            400,
            "Adres yalnızca küçük İngilizce harf, rakam ve kısa çizgi içerebilir.",
        ));
    }
    Ok(value)
}
fn email(body: &Value) -> AppResult<String> {
    let value = text(body, "email", "E-posta", 254)?.to_lowercase();
    if value.contains(char::is_whitespace)
        || !value.split_once('@').is_some_and(|(local, domain)| {
            !local.is_empty()
                && domain.contains('.')
                && !domain.contains('@')
                && !domain.starts_with('.')
                && !domain.ends_with('.')
        })
    {
        return Err(AppError::new(400, "Geçerli bir e-posta girin."));
    }
    Ok(value)
}
fn table_count(body: &Value) -> AppResult<i64> {
    body["tableCount"]
        .as_i64()
        .filter(|v| (1..=200).contains(v))
        .ok_or_else(|| AppError::new(400, "Masa sayısı 1–200 arasında olmalı."))
}
fn theme(body: &Value, defaults: bool) -> AppResult<(String, String)> {
    fn color(value: &Value, default: Option<&str>) -> AppResult<String> {
        let value = value
            .as_str()
            .filter(|v| !v.is_empty())
            .or(default)
            .unwrap_or("");
        if value.len() != 7
            || !value.starts_with('#')
            || !value[1..].bytes().all(|v| v.is_ascii_hexdigit())
        {
            return Err(AppError::new(400, "Geçerli bir renk seçin."));
        }
        Ok(value.to_lowercase())
    }
    let primary = color(&body["primaryColor"], defaults.then_some("#162620"))?;
    let background = color(&body["backgroundColor"], defaults.then_some("#c5e3ef"))?;
    let bytes = hex::decode(&primary[1..]).map_err(AppError::internal)?;
    let mut luminance = 0.0;
    for (i, weight) in [0.2126, 0.7152, 0.0722].iter().enumerate() {
        let value = f64::from(bytes[i]) / 255.0;
        luminance += weight
            * if value <= 0.04045 {
                value / 12.92
            } else {
                ((value + 0.055) / 1.055).powf(2.4)
            };
    }
    if 1.05 / (luminance + 0.05) < 4.5 {
        return Err(AppError::new(
            400,
            "Buton rengi daha koyu olmalı; beyaz yazı yeterince okunmuyor.",
        ));
    }
    Ok((primary, background))
}

async fn signed_user(state: &AppState, headers: &HeaderMap) -> AppResult<Value> {
    let user = auth::require_user(state, headers).await?;
    if !state.config.admin_email.is_empty()
        && user["email"]
            .as_str()
            .unwrap_or("")
            .eq_ignore_ascii_case(&state.config.admin_email)
    {
        let c = state.db.lock().await;
        let tx = c
            .transaction_with_behavior(libsql::TransactionBehavior::Immediate)
            .await?;
        tx.execute("INSERT INTO platform_admins (user_id,created_at) SELECT ?,? WHERE NOT EXISTS (SELECT 1 FROM platform_admins)",params![user["id"].as_str().unwrap_or(""),now()]).await?;
        tx.execute("INSERT OR IGNORE INTO memberships (user_id,organization_id,scope,role,email,created_at) SELECT ?,'org-avlu','*','owner',?,? WHERE changes()=1",params![user["id"].as_str().unwrap_or(""),user["email"].as_str().unwrap_or(""),now()]).await?;
        tx.commit().await?;
    }
    Ok(user)
}
async fn platform(state: &AppState, user: &Value) -> AppResult<bool> {
    let c = state.db.lock().await;
    Ok(db::first(
        &c,
        "SELECT user_id FROM platform_admins WHERE user_id=?",
        vec![user["id"].clone()],
    )
    .await?
    .is_some())
}
async fn can_manage(state: &AppState, user: &Value, org: &str) -> AppResult<bool> {
    if platform(state, user).await? {
        return Ok(true);
    }
    let c = state.db.lock().await;
    Ok(db::first(&c,"SELECT user_id FROM memberships WHERE user_id=? AND organization_id=? AND scope='*' AND role='owner'",vec![user["id"].clone(),json!(org)]).await?.is_some())
}
async fn require_manage(state: &AppState, user: &Value, org: &str) -> AppResult<()> {
    if !can_manage(state, user, org).await? {
        return Err(AppError::new(403, "Bu işletmeyi yönetme yetkiniz yok."));
    }
    Ok(())
}

async fn branches(state: &AppState, user: &Value) -> AppResult<Vec<Value>> {
    let items = {
        let c = state.db.lock().await;
        db::rows(&c,&format!("SELECT b.id,{} AS plan,MAX(CASE m.role WHEN 'owner' THEN 3 WHEN 'manager' THEN 2 WHEN 'staff' THEN 1 ELSE 0 END) AS level FROM branches b JOIN organizations o ON o.id=b.organization_id JOIN memberships m ON m.organization_id=b.organization_id AND (m.scope='*' OR m.scope=b.id) WHERE m.user_id=? GROUP BY b.id ORDER BY o.name,b.name",plan_sql("o.id")),vec![user["id"].clone()]).await?
    };
    let mut result = Vec::new();
    for item in items {
        let level = item["level"].as_i64().unwrap_or(0);
        if level == 0 {
            continue;
        }
        let mut cafe =
            branch_context(State(state.clone()), item["id"].as_str().unwrap_or("")).await?;
        cafe["role"] = json!(match level {
            3 => "owner",
            2 => "manager",
            _ => "staff",
        });
        cafe["plan"] = json!(if item["plan"] == "premium" {
            "premium"
        } else {
            "free"
        });
        result.push(cafe);
    }
    Ok(result)
}
async fn access(
    state: &AppState,
    user: &Value,
    branch: Option<&String>,
    manage: bool,
) -> AppResult<Value> {
    let list = branches(state, user).await?;
    list.into_iter()
        .find(|cafe| branch.is_none_or(|id| cafe["id"] == *id))
        .filter(|cafe| !manage || cafe["role"] != "staff")
        .ok_or_else(|| AppError::new(403, "Bu şube için yetkiniz yok."))
}

pub async fn bootstrap(State(state): State<AppState>, headers: HeaderMap) -> AppResult<Response> {
    let user = match signed_user(&state, &headers).await {
        Ok(user) => user,
        Err(error) if error.status == StatusCode::UNAUTHORIZED => {
            return Ok(json_response(
                json!({"user":null,"branches":[],"platformPath":null}),
                StatusCode::OK,
            ));
        }
        Err(error) => return Err(error),
    };
    let list = branches(&state, &user).await?;
    let admin = platform(&state, &user).await?;
    Ok(json_response(
        json!({"user":user,"branches":list,"platformPath":if admin{Some(PLATFORM_PATH)}else{None}}),
        StatusCode::OK,
    ))
}

async fn create_qrs(c: &Connection, branch: &str, count: i64, timestamp: i64) -> AppResult<()> {
    for table in 1..=count {
        c.execute("INSERT OR IGNORE INTO qr_links (code,cafe_id,table_number,created_at) VALUES (?,?,?,?)",params![random_token(16)?,branch,table,timestamp]).await?;
    }
    Ok(())
}

pub async fn handle(
    State(state): State<AppState>,
    Query(query): Query<HashMap<String, String>>,
    request: Request,
) -> AppResult<Response> {
    let path = request.uri().path().to_owned();
    let method = request.method().clone();
    let hidden = (path == "/api/platform/organizations"
        && (method == Method::GET || method == Method::POST))
        || path == "/api/platform/plan";
    let user = match signed_user(&state, request.headers()).await {
        Err(error) if hidden && error.status == StatusCode::UNAUTHORIZED => {
            return Err(AppError::new(404, "Bulunamadı."));
        }
        other => other?,
    };
    if hidden && !platform(&state, &user).await? {
        return Err(AppError::new(404, "Bulunamadı."));
    }
    let branch = query.get("branchId");
    let cafe = if path.starts_with("/api/admin/") {
        Some(access(&state, &user, branch, path.ends_with("/qr")).await?)
    } else {
        None
    };
    let body = if method == Method::GET {
        json!({})
    } else {
        read_json(request, &state.config).await?
    };
    let timestamp = now();
    let output = match (path.as_str(), method.as_str()) {
        ("/api/admin/feedback", "GET") => {
            let c = state.db.lock().await;
            let cafe = cafe.as_ref().unwrap();
            // Free plans see the last 30 days; older messages stay stored and reappear after an upgrade.
            let since = if cafe["plan"] == "premium" {
                0
            } else {
                timestamp - FREE_HISTORY_MS
            };
            json!({"items":db::rows(&c,&format!("SELECT {FEEDBACK} FROM feedback WHERE cafe_id=? AND created_at>=? ORDER BY created_at DESC LIMIT 500"),vec![cafe["id"].clone(),json!(since)]).await?})
        }
        ("/api/admin/feedback", "PATCH") => {
            let cafe = cafe.unwrap();
            let id = text(&body, "id", "Bildirim", 160)?;
            let c = state.db.lock().await;
            let tx = c
                .transaction_with_behavior(libsql::TransactionBehavior::Immediate)
                .await?;
            let old = db::first(
                &tx,
                "SELECT status FROM feedback WHERE id=? AND cafe_id=?",
                vec![json!(id), cafe["id"].clone()],
            )
            .await?
            .ok_or_else(|| AppError::new(404, "Bildirim bulunamadı."))?;
            let current = old["status"].as_i64().unwrap_or(0);
            let target = body["status"]
                .as_i64()
                .filter(|target| *target == current + 1 && *target <= 2)
                .ok_or_else(|| {
                    AppError::new(
                        409,
                        "Bildirim başka bir ekranda güncellenmiş olabilir. Listeyi yenileyin.",
                    )
                })?;
            let reply = text(&body, "reply", "Müşteriye durum mesajı", 300)?;
            let changed=tx.execute("UPDATE feedback SET status=?,reply=?,updated_at=? WHERE id=? AND cafe_id=? AND status=?",params![target,reply.clone(),timestamp,id.clone(),cafe["id"].as_str().unwrap_or(""),current]).await?;
            if changed == 0 {
                return Err(AppError::new(
                    409,
                    "Bildirim başka bir ekranda güncellendi.",
                ));
            }
            tx.execute("INSERT INTO feedback_events (id,feedback_id,actor_id,status,reply,created_at) VALUES (?,?,?,?,?,?)",params![random_token(16)?,id,user["id"].as_str().unwrap_or(""),target,reply,timestamp]).await?;
            tx.commit().await?;
            json!({"ok":true})
        }
        ("/api/admin/qr", "GET") => {
            let c = state.db.lock().await;
            let cafe = cafe.unwrap();
            json!({"tableCount":cafe["tableCount"],"items":db::rows(&c,"SELECT code,table_number AS tableNumber FROM qr_links WHERE cafe_id=? ORDER BY table_number",vec![cafe["id"].clone()]).await?})
        }
        ("/api/admin/qr", "POST") => {
            let cafe = cafe.unwrap();
            let c = state.db.lock().await;
            let tx = c.transaction().await?;
            let branch = cafe["id"].as_str().unwrap_or("");
            let current = db::first(
                &tx,
                "SELECT table_count FROM branches WHERE id=?",
                vec![json!(branch)],
            )
            .await?
            .ok_or_else(|| AppError::new(404, "Şube bulunamadı."))?["table_count"]
                .as_i64()
                .unwrap_or(0);
            let count = if body.get("tableCount").is_some() {
                table_count(&body)?
            } else {
                current
            };
            if count < current {
                return Err(AppError::new(
                    400,
                    "Mevcut masa kodlarını korumak için masa sayısı azaltılamaz.",
                ));
            }
            if count > current && count > FREE_TABLES && cafe["plan"] != "premium" {
                return Err(table_limit());
            }
            tx.execute(
                "UPDATE branches SET table_count=? WHERE id=?",
                params![count, branch],
            )
            .await?;
            create_qrs(&tx, branch, count, timestamp).await?;
            tx.commit().await?;
            json!({"ok":true})
        }
        ("/api/platform/organizations", "GET") => {
            let c = state.db.lock().await;
            json!({"organizations":db::rows(&c,&format!("SELECT o.id,o.name,o.slug,t.primary_color AS primaryColor,t.background_color AS backgroundColor,CASE WHEN t.logo_key IS NULL THEN NULL ELSE '/api/logo/'||o.id||'?v='||t.updated_at END AS logoUrl,{} AS plan,COALESCE(p.plan,'free') AS storedPlan,p.plan_until AS planUntil FROM organizations o JOIN branding t ON t.organization_id=o.id LEFT JOIN organization_plans p ON p.organization_id=o.id ORDER BY o.created_at DESC",plan_sql("o.id")),vec![]).await?,"branches":db::rows(&c,"SELECT id,organization_id AS organizationId,name,slug,table_count AS tableCount,(SELECT '/q/'||code FROM qr_links WHERE cafe_id=branches.id ORDER BY table_number LIMIT 1) AS customerPath FROM branches ORDER BY created_at,id",vec![]).await?})
        }
        ("/api/platform/organizations", "POST") => {
            let name = text(&body, "name", "Kafe adı", 80)?;
            let address = slug(&body, "slug")?;
            let branch_name = text(&body, "branchName", "Şube adı", 80)?;
            let branch_slug = slug(&body, "branchSlug")?;
            let count = table_count(&body)?;
            let email = email(&body)?;
            let (primary, background) = theme(&body, true)?;
            let org = random_token(16)?;
            let branch = random_token(16)?;
            let token = random_token(32)?;
            let invite = random_token(16)?;
            let c = state.db.lock().await;
            let tx = c
                .transaction_with_behavior(libsql::TransactionBehavior::Immediate)
                .await?;
            if db::first(
                &tx,
                "SELECT id FROM organizations WHERE slug=?",
                vec![json!(address)],
            )
            .await?
            .is_some()
            {
                return Err(AppError::new(409, "Bu kafe adresi zaten kullanılıyor."));
            }
            tx.execute(
                "INSERT INTO organizations VALUES (?,?,?,?)",
                params![org.clone(), name, address, timestamp],
            )
            .await?;
            tx.execute("INSERT INTO branches (id,organization_id,name,slug,table_count,created_at) VALUES (?,?,?,?,?,?)",params![branch.clone(),org.clone(),branch_name,branch_slug,count,timestamp]).await?;
            tx.execute("INSERT INTO branding (organization_id,primary_color,background_color,updated_at) VALUES (?,?,?,?)",params![org.clone(),primary,background,timestamp]).await?;
            // Businesses you onboard yourself start on premium; self-serve sign-ups start free.
            tx.execute("INSERT INTO organization_plans (organization_id,plan,plan_until,updated_at) VALUES (?,'premium',NULL,?)",params![org.clone(),timestamp]).await?;
            tx.execute("INSERT INTO invitations (id,token_hash,organization_id,scope,role,email,created_by,created_at,expires_at) VALUES (?,?,?,'*','owner',?,?,?,?)",params![invite.clone(),hash(&token),org.clone(),email,user["id"].as_str().unwrap_or(""),timestamp,timestamp+INVITE_TTL]).await?;
            create_qrs(&tx, &branch, count, timestamp).await?;
            let qr = db::first(
                &tx,
                "SELECT code FROM qr_links WHERE cafe_id=? ORDER BY table_number LIMIT 1",
                vec![json!(branch)],
            )
            .await?
            .unwrap();
            tx.commit().await?;
            json!({"organizationId":org,"branchId":branch,"invite":{"id":invite,"token":token,"expiresAt":timestamp+INVITE_TTL},"customerPath":format!("/q/{}",qr["code"].as_str().unwrap_or(""))})
        }
        ("/api/platform/organizations", "PATCH") => {
            let org = text(&body, "organizationId", "İşletme", 80)?;
            require_manage(&state, &user, &org).await?;
            let name = text(&body, "name", "Kafe adı", 80)?;
            let (primary, background) = theme(&body, false)?;
            let c = state.db.lock().await;
            let current = db::first(
                &c,
                "SELECT primary_color AS primaryColor,background_color AS backgroundColor FROM branding WHERE organization_id=?",
                vec![json!(org)],
            )
            .await?
            .ok_or_else(|| AppError::new(404, "İşletme bulunamadı."))?;
            if (current["primaryColor"] != primary.as_str()
                || current["backgroundColor"] != background.as_str())
                && !premium_on(&c, &org).await?
            {
                return Err(AppError::new(
                    403,
                    "Logo ve renkler Premium planda değiştirilebilir.",
                ));
            }
            let tx = c.transaction().await?;
            if tx
                .execute(
                    "UPDATE organizations SET name=? WHERE id=?",
                    params![name, org.clone()],
                )
                .await?
                == 0
            {
                return Err(AppError::new(404, "İşletme bulunamadı."));
            }
            tx.execute("UPDATE branding SET primary_color=?,background_color=?,updated_at=? WHERE organization_id=?",params![primary,background,timestamp,org]).await?;
            tx.commit().await?;
            json!({"ok":true})
        }
        ("/api/platform/branches", "POST") => {
            let org = text(&body, "organizationId", "İşletme", 80)?;
            require_manage(&state, &user, &org).await?;
            let name = text(&body, "name", "Şube adı", 80)?;
            let address = slug(&body, "slug")?;
            let count = table_count(&body)?;
            let id = random_token(16)?;
            let c = state.db.lock().await;
            let tx = c
                .transaction_with_behavior(libsql::TransactionBehavior::Immediate)
                .await?;
            if db::first(
                &tx,
                "SELECT id FROM organizations WHERE id=?",
                vec![json!(org)],
            )
            .await?
            .is_none()
            {
                return Err(AppError::new(404, "İşletme bulunamadı."));
            }
            if db::first(
                &tx,
                "SELECT id FROM branches WHERE organization_id=? AND slug=?",
                vec![json!(org), json!(address)],
            )
            .await?
            .is_some()
            {
                return Err(AppError::new(409, "Şube adresi zaten kullanılıyor."));
            }
            if !premium_on(&tx, &org).await? {
                let existing = db::first(
                    &tx,
                    "SELECT COUNT(*) AS n FROM branches WHERE organization_id=?",
                    vec![json!(org)],
                )
                .await?
                .and_then(|row| row["n"].as_i64())
                .unwrap_or(0);
                if existing >= FREE_BRANCHES {
                    return Err(plan_limit(format!(
                        "Ücretsiz planda {FREE_BRANCHES} şube açılabilir."
                    )));
                }
                if count > FREE_TABLES {
                    return Err(table_limit());
                }
            }
            tx.execute("INSERT INTO branches (id,organization_id,name,slug,table_count,created_at) VALUES (?,?,?,?,?,?)",params![id.clone(),org,name,address,count,timestamp]).await?;
            create_qrs(&tx, &id, count, timestamp).await?;
            tx.commit().await?;
            json!({"id":id})
        }
        ("/api/invitations", "POST") => {
            let org = text(&body, "organizationId", "İşletme", 80)?;
            let email = email(&body)?;
            let role = body["role"]
                .as_str()
                .filter(|r| ["owner", "manager", "staff"].contains(r))
                .ok_or_else(|| AppError::new(400, "Geçerli bir rol seçin."))?;
            let scope = if role == "owner" {
                "*".into()
            } else {
                text(&body, "branchId", "Şube", 80)?
            };
            if !can_manage(&state, &user, &org).await? {
                let c = state.db.lock().await;
                if role!="staff"||db::first(&c,"SELECT user_id FROM memberships WHERE user_id=? AND organization_id=? AND scope=? AND role='manager'",vec![user["id"].clone(),json!(org),json!(scope)]).await?.is_none(){return Err(AppError::new(403,"Bu daveti oluşturma yetkiniz yok."));}
            }
            let c = state.db.lock().await;
            if db::first(
                &c,
                "SELECT id FROM organizations WHERE id=?",
                vec![json!(org)],
            )
            .await?
            .is_none()
            {
                return Err(AppError::new(404, "İşletme bulunamadı."));
            }
            if scope != "*"
                && db::first(
                    &c,
                    "SELECT id FROM branches WHERE id=? AND organization_id=?",
                    vec![json!(scope), json!(org)],
                )
                .await?
                .is_none()
            {
                return Err(AppError::new(400, "Şube işletmeye ait değil."));
            }
            if !premium_on(&c, &org).await? {
                let seats = db::first(&c,"SELECT (SELECT COUNT(DISTINCT user_id) FROM memberships WHERE organization_id=?)+(SELECT COUNT(*) FROM invitations WHERE organization_id=? AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at>?) AS n",vec![json!(org),json!(org),json!(timestamp)]).await?.and_then(|row| row["n"].as_i64()).unwrap_or(0);
                if seats >= FREE_MEMBERS {
                    return Err(plan_limit(format!(
                        "Ücretsiz planda en fazla {FREE_MEMBERS} ekip üyesi olabilir."
                    )));
                }
            }
            let id = random_token(16)?;
            let token = random_token(32)?;
            c.execute("INSERT INTO invitations (id,token_hash,organization_id,scope,role,email,created_by,created_at,expires_at) VALUES (?,?,?,?,?,?,?,?,?)",params![id.clone(),hash(&token),org,scope,role,email,user["id"].as_str().unwrap_or(""),timestamp,timestamp+INVITE_TTL]).await?;
            json!({"id":id,"token":token,"expiresAt":timestamp+INVITE_TTL})
        }
        ("/api/invitations", "PATCH") => {
            let token = body["token"].as_str().unwrap_or("");
            if !is_hex(token, 64) {
                return Err(AppError::new(404, "Davet geçersiz."));
            }
            let c = state.db.lock().await;
            let tx = c
                .transaction_with_behavior(libsql::TransactionBehavior::Immediate)
                .await?;
            let invite = db::first(
                &tx,
                "SELECT * FROM invitations WHERE token_hash=?",
                vec![json!(hash(token))],
            )
            .await?
            .ok_or_else(|| AppError::new(404, "Davet bulunamadı."))?;
            if !invite["revoked_at"].is_null()
                || !invite["accepted_at"].is_null()
                || invite["expires_at"].as_i64().unwrap_or(0) <= timestamp
            {
                return Err(AppError::new(
                    410,
                    "Davet kullanılmış, iptal edilmiş veya süresi dolmuş.",
                ));
            }
            if user["email"].as_str().unwrap_or("").to_lowercase()
                != invite["email"].as_str().unwrap_or("")
            {
                return Err(AppError::new(
                    403,
                    "Davet edilen e-posta adresiyle giriş yapın.",
                ));
            }
            let org = invite["organization_id"].as_str().unwrap_or("");
            let scope = invite["scope"].as_str().unwrap_or("");
            tx.execute("UPDATE invitations SET accepted_by=?,accepted_at=? WHERE token_hash=? AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at>?",params![user["id"].as_str().unwrap_or(""),timestamp,hash(token),timestamp]).await?;
            tx.execute("INSERT INTO memberships (user_id,organization_id,scope,role,email,created_at) SELECT ?,?,?,?,?,? WHERE changes()=1 ON CONFLICT(user_id,organization_id,scope) DO UPDATE SET role=excluded.role,email=excluded.email",params![user["id"].as_str().unwrap_or(""),org,scope,invite["role"].as_str().unwrap_or(""),invite["email"].as_str().unwrap_or(""),timestamp]).await?;
            let branch = if scope == "*" {
                db::first(&tx,"SELECT id FROM branches WHERE organization_id=? ORDER BY created_at,id LIMIT 1",vec![json!(org)]).await?.map(|v|v["id"].clone()).unwrap_or(Value::Null)
            } else {
                json!(scope)
            };
            tx.commit().await?;
            json!({"branchId":branch})
        }
        ("/api/organizations", "POST") => {
            // Self-serve: any verified account can open one free business and becomes its owner.
            let name = text(&body, "name", "İşletme adı", 80)?;
            let branch_name = text(&body, "branchName", "Şube adı", 80)?;
            let count = table_count(&body)?;
            if count > FREE_TABLES {
                return Err(AppError::new(
                    400,
                    format!("Ücretsiz planda en fazla {FREE_TABLES} masa olabilir."),
                ));
            }
            let org = random_token(16)?;
            let branch = random_token(16)?;
            let c = state.db.lock().await;
            let tx = c
                .transaction_with_behavior(libsql::TransactionBehavior::Immediate)
                .await?;
            if db::first(&tx,&format!("SELECT o.id FROM memberships m JOIN organizations o ON o.id=m.organization_id WHERE m.user_id=? AND m.scope='*' AND m.role='owner' AND {}='free' LIMIT 1",plan_sql("o.id")),vec![user["id"].clone()]).await?.is_some() {
                return Err(AppError::new(409, "Ücretsiz planda bir işletme açabilirsiniz."));
            }
            let base = Some(slugify(&name))
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| "isletme".into());
            let address = if db::first(
                &tx,
                "SELECT id FROM organizations WHERE slug=?",
                vec![json!(base)],
            )
            .await?
            .is_some()
            {
                format!("{base}-{}", random_token(3)?)
            } else {
                base
            };
            let branch_slug = Some(slugify(&branch_name))
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| "merkez".into());
            tx.execute(
                "INSERT INTO organizations VALUES (?,?,?,?)",
                params![org.clone(), name, address, timestamp],
            )
            .await?;
            tx.execute("INSERT INTO branches (id,organization_id,name,slug,table_count,created_at) VALUES (?,?,?,?,?,?)",params![branch.clone(),org.clone(),branch_name,branch_slug,count,timestamp]).await?;
            tx.execute("INSERT INTO branding (organization_id,primary_color,background_color,updated_at) VALUES (?,'#162620','#c5e3ef',?)",params![org.clone(),timestamp]).await?;
            tx.execute("INSERT INTO organization_plans (organization_id,plan,plan_until,updated_at) VALUES (?,'free',NULL,?)",params![org.clone(),timestamp]).await?;
            tx.execute("INSERT INTO memberships (user_id,organization_id,scope,role,email,created_at) VALUES (?,?,'*','owner',?,?)",params![user["id"].as_str().unwrap_or(""),org.clone(),user["email"].as_str().unwrap_or("").to_lowercase(),timestamp]).await?;
            create_qrs(&tx, &branch, count, timestamp).await?;
            tx.commit().await?;
            json!({"organizationId":org,"branchId":branch})
        }
        ("/api/platform/plan", "PATCH") => {
            // Plans are granted by hand from the platform panel; there is no payment provider.
            let org = text(&body, "organizationId", "İşletme", 80)?;
            let plan = body["plan"]
                .as_str()
                .filter(|p| ["free", "premium"].contains(p))
                .ok_or_else(|| AppError::new(400, "Geçerli bir plan seçin."))?;
            let until = match &body["planUntil"] {
                Value::Null => None,
                value => Some(
                    value
                        .as_i64()
                        .filter(|v| *v > 0)
                        .ok_or_else(|| AppError::new(400, "Geçerli bir bitiş tarihi seçin."))?,
                ),
            };
            let c = state.db.lock().await;
            if db::first(
                &c,
                "SELECT id FROM organizations WHERE id=?",
                vec![json!(org)],
            )
            .await?
            .is_none()
            {
                return Err(AppError::new(404, "İşletme bulunamadı."));
            }
            c.execute("INSERT INTO organization_plans (organization_id,plan,plan_until,updated_at) VALUES (?,?,?,?) ON CONFLICT(organization_id) DO UPDATE SET plan=excluded.plan,plan_until=excluded.plan_until,updated_at=excluded.updated_at",params![org,plan,if plan=="premium"{until}else{None},timestamp]).await?;
            json!({"ok":true})
        }
        ("/api/team", "GET" | "DELETE") => {
            let org = query
                .get("organizationId")
                .filter(|v| !v.is_empty())
                .ok_or_else(|| AppError::new(400, "İşletme seçin."))?;
            let scope = if can_manage(&state, &user, org).await? {
                None
            } else {
                let cafe = access(&state, &user, branch, true).await?;
                if cafe["organizationId"] != *org {
                    return Err(AppError::new(403, "Yetkiniz yok."));
                }
                Some(cafe["id"].as_str().unwrap_or("").to_owned())
            };
            let clause = if scope.is_some() { " AND scope=?" } else { "" };
            let mut args = vec![json!(org)];
            if let Some(scope) = &scope {
                args.push(json!(scope));
            }
            let c = state.db.lock().await;
            if method == Method::GET {
                json!({"members":db::rows(&c,&format!("SELECT user_id AS userId,email,role,scope FROM memberships WHERE organization_id=?{clause} ORDER BY created_at"),args.clone()).await?,"invites":db::rows(&c,&format!("SELECT id,email,role,scope,expires_at AS expiresAt,accepted_at AS acceptedAt,revoked_at AS revokedAt FROM invitations WHERE organization_id=?{clause} ORDER BY created_at DESC LIMIT 100"),args).await?})
            } else {
                let tx = c
                    .transaction_with_behavior(libsql::TransactionBehavior::Immediate)
                    .await?;
                if let Some(invite) = body["inviteId"].as_str() {
                    let mut args = vec![json!(timestamp), json!(invite), json!(org)];
                    if let Some(scope) = &scope {
                        args.push(json!(scope));
                    }
                    let changed=tx.execute(&format!("UPDATE invitations SET revoked_at=? WHERE id=? AND organization_id=? AND accepted_at IS NULL{}",if scope.is_some(){" AND scope=? AND role='staff'"}else{""}),db::params(args)).await?;
                    if changed == 0 {
                        return Err(AppError::new(404, "Davet bulunamadı veya kullanılmış."));
                    }
                } else {
                    let target = text(&body, "scope", "Yetki kapsamı", 80)?;
                    let user_id = text(&body, "userId", "Kullanıcı", 160)?;
                    if scope.as_ref().is_some_and(|scope| *scope != target) {
                        return Err(AppError::new(403, "Yetkiniz yok."));
                    }
                    let changed=tx.execute(&format!("DELETE FROM memberships WHERE user_id=? AND organization_id=? AND scope=? AND (?<>'*' OR (SELECT COUNT(*) FROM memberships WHERE organization_id=? AND scope='*' AND role='owner')>1){}",if scope.is_some(){" AND role='staff'"}else{""}),params![user_id.clone(),org.as_str(),target.clone(),target.clone(),org.as_str()]).await?;
                    if changed == 0 {
                        return Err(AppError::new(
                            409,
                            "Son işletme sahibi kaldırılamaz veya üyelik bulunamadı.",
                        ));
                    }
                    tx.execute("UPDATE invitations SET revoked_at=? WHERE organization_id=? AND created_by=? AND (?='*' OR scope=?) AND accepted_at IS NULL AND revoked_at IS NULL AND NOT EXISTS (SELECT 1 FROM memberships m WHERE m.user_id=invitations.created_by AND m.organization_id=invitations.organization_id AND (m.scope='*' AND m.role='owner' OR (m.scope=invitations.scope AND m.role='manager' AND invitations.role='staff')))",params![timestamp,org.as_str(),user_id,target.clone(),target]).await?;
                }
                tx.commit().await?;
                json!({"ok":true})
            }
        }
        _ => return Err(AppError::new(404, "Bulunamadı.")),
    };
    let created = method == Method::POST
        && [
            "/api/platform/organizations",
            "/api/platform/branches",
            "/api/invitations",
            "/api/organizations",
        ]
        .contains(&path.as_str());
    Ok(json_response(
        output,
        if created {
            StatusCode::CREATED
        } else {
            StatusCode::OK
        },
    ))
}

pub async fn upload_logo(
    State(state): State<AppState>,
    Path(org): Path<String>,
    request: Request,
) -> AppResult<Response> {
    let user = signed_user(&state, request.headers()).await?;
    require_manage(&state, &user, &org).await?;
    crate::check_origin(request.headers(), &state.config)?;
    if !is_premium(&state, &org).await? {
        return Err(AppError::new(
            403,
            "Logo ve renkler Premium planda değiştirilebilir.",
        ));
    }
    let mime = crate::header(request.headers(), "content-type")
        .unwrap_or("")
        .to_lowercase();
    let bytes = axum::body::to_bytes(request.into_body(), 256 * 1024)
        .await
        .map_err(|_| AppError::new(413, "Dosya veya istek çok büyük."))?;
    super::images::inspect(&bytes, &mime)?;
    let c = state.db.lock().await;
    let tx = c.transaction().await?;
    if db::first(
        &tx,
        "SELECT organization_id FROM branding WHERE organization_id=?",
        vec![json!(org)],
    )
    .await?
    .is_none()
    {
        return Err(AppError::new(404, "İşletme bulunamadı."));
    }
    let timestamp = now();
    let key = format!("logos/{org}/{}", random_token(16)?);
    use sha2::Digest;
    let etag = format!("\"{}\"", &hex::encode(sha2::Sha256::digest(&bytes))[..32]);
    tx.execute(
        "INSERT INTO files (key,content_type,etag,body,created_at) VALUES (?,?,?,?,?)",
        params![key.clone(), mime.clone(), etag, bytes.to_vec(), timestamp],
    )
    .await?;
    tx.execute(
        "UPDATE branding SET logo_key=?,logo_type=?,updated_at=? WHERE organization_id=?",
        params![key, mime, timestamp, org.clone()],
    )
    .await?;
    tx.commit().await?;
    Ok(json_response(
        json!({"logoUrl":format!("/api/logo/{org}?v={timestamp}")}),
        StatusCode::OK,
    ))
}
