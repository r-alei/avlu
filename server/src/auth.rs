use axum::{
    body::to_bytes,
    extract::{Path, Query, Request, State},
    http::{HeaderMap, HeaderValue, StatusCode, header::SET_COOKIE},
    response::{IntoResponse, Response},
};
use base64::{Engine, engine::general_purpose::STANDARD};
use hmac::{Hmac, Mac};
use jsonwebtoken::{Algorithm, DecodingKey, EncodingKey, Header, Validation, decode, encode};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sha2::Sha256;
use std::collections::HashMap;
use subtle::ConstantTimeEq;
use unicode_normalization::UnicodeNormalization;

use crate::{
    AppError, AppResult, AppState, check_origin, db, hash, header, json_response, mail, now,
    random_token,
};

fn provider_error(status: u16, code: &str, message: &str) -> Response {
    json_response(
        if status == 503 {
            json!({"code":code,"message":message,"error":message})
        } else {
            json!({"code": code, "message": message})
        },
        StatusCode::from_u16(status).unwrap(),
    )
}

fn valid_username(username: &str) -> bool {
    (3..=30).contains(&username.len())
        && username
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || c == b'_' || c == b'.')
}

fn password_policy_error(password: &str) -> Option<Response> {
    match password.encode_utf16().count() {
        0..=5 => Some(provider_error(
            400,
            "PASSWORD_TOO_SHORT",
            "Parola en az 6 karakter olmalı.",
        )),
        129.. => Some(provider_error(
            400,
            "PASSWORD_TOO_LONG",
            "Parola en fazla 128 karakter olmalı.",
        )),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[tokio::test]
    async fn public_email_limits_commit_and_reject_resend_without_smtp() {
        let db = crate::db::Db::local(":memory:").await.unwrap();
        db.migrate().await.unwrap();
        let mut config = crate::Config::local("https://example.test".into());
        config.mail = mail::MailMode::Disabled;
        let state = AppState {
            db,
            config: std::sync::Arc::new(config),
        };
        assert!(
            email_limit(
                &state,
                "owner@example.test",
                &HeaderMap::new(),
                "send-verification-email"
            )
            .await
            .unwrap()
            .is_none()
        );
        let blocked = email_limit(
            &state,
            "owner@example.test",
            &HeaderMap::new(),
            "send-verification-email",
        )
        .await
        .unwrap()
        .unwrap();
        assert_eq!(blocked.status(), StatusCode::TOO_MANY_REQUESTS);
        assert!(blocked.headers().contains_key("x-retry-after"));
    }
}

fn redirect(location: &str) -> Response {
    (
        StatusCode::FOUND,
        [
            ("location", location),
            ("cache-control", "no-store"),
            ("referrer-policy", "no-referrer"),
        ],
    )
        .into_response()
}

pub async fn password_hash(state: &AppState, password: String, salt: String) -> AppResult<String> {
    let permit = state
        .config
        .password_slots
        .clone()
        .acquire_owned()
        .await
        .map_err(AppError::internal)?;
    tokio::task::spawn_blocking(move || {
        let _permit = permit;
        let mut output = [0u8; 64];
        let params = scrypt::Params::new(14, 16, 1, 64).map_err(AppError::internal)?;
        let normalized: String = password.nfkc().collect();
        // Better Auth feeds the *hex string* salt to scrypt, not decoded bytes.
        scrypt::scrypt(normalized.as_bytes(), salt.as_bytes(), &params, &mut output)
            .map_err(AppError::internal)?;
        Ok(format!("{salt}:{}", hex::encode(output)))
    })
    .await
    .map_err(AppError::internal)?
}

fn cookie_name(state: &AppState, suffix: &str) -> String {
    format!(
        "{}avlu.{suffix}",
        if state.config.origin.starts_with("https:") {
            "__Secure-"
        } else {
            ""
        }
    )
}

fn signature(state: &AppState, token: &str) -> String {
    let mut mac = Hmac::<Sha256>::new_from_slice(state.config.auth_secret.as_bytes())
        .expect("HMAC accepts any key size");
    mac.update(token.as_bytes());
    STANDARD.encode(mac.finalize().into_bytes())
}

fn signed_cookie(state: &AppState, headers: &HeaderMap, suffix: &str) -> Option<String> {
    let name = cookie_name(state, suffix);
    let encoded = header(headers, "cookie")?
        .split(';')
        .filter_map(|part| part.trim().split_once('='))
        .find(|(key, _)| *key == name)?
        .1;
    let decoded = percent_encoding::percent_decode_str(encoded)
        .decode_utf8()
        .ok()?;
    let (token, supplied) = decoded.rsplit_once('.')?;
    let expected = signature(state, token);
    if bool::from(expected.as_bytes().ct_eq(supplied.as_bytes())) {
        Some(token.to_owned())
    } else {
        None
    }
}

fn set_cookie(
    state: &AppState,
    response: &mut Response,
    suffix: &str,
    value: &str,
    max_age: Option<i64>,
) {
    let signed = format!("{value}.{}", signature(state, value));
    let encoded =
        percent_encoding::utf8_percent_encode(&signed, percent_encoding::NON_ALPHANUMERIC)
            .to_string();
    let cookie = format!(
        "{}={encoded}; Path=/; HttpOnly; SameSite=Lax{}{}",
        cookie_name(state, suffix),
        if state.config.origin.starts_with("https:") {
            "; Secure"
        } else {
            ""
        },
        max_age
            .map(|age| format!("; Max-Age={age}"))
            .unwrap_or_default()
    );
    if let Ok(value) = HeaderValue::from_str(&cookie) {
        response.headers_mut().append(SET_COOKIE, value);
    }
}

fn iso(timestamp: &Value) -> Value {
    timestamp
        .as_i64()
        .and_then(chrono::DateTime::from_timestamp_millis)
        .map(|date| json!(date.to_rfc3339_opts(chrono::SecondsFormat::Millis, true)))
        .unwrap_or(Value::Null)
}

fn user_json(mut user: Value) -> Value {
    user["emailVerified"] = json!(user["emailVerified"].as_i64() == Some(1));
    for field in ["createdAt", "updatedAt"] {
        user[field] = iso(&user[field]);
    }
    user
}

pub async fn session(state: &AppState, headers: &HeaderMap) -> AppResult<Option<Value>> {
    if state.config.auth_secret.len() < 32 {
        return Ok(None);
    }
    let Some(token) = signed_cookie(state, headers, "session_token") else {
        return Ok(None);
    };
    let connection = state.db.lock().await;
    let Some(mut row) = db::first(
        &connection,
        "SELECT * FROM auth_sessions WHERE token=?",
        vec![json!(token)],
    )
    .await?
    else {
        return Ok(None);
    };
    if row["expiresAt"].as_i64().unwrap_or(0) <= now() {
        connection
            .execute("DELETE FROM auth_sessions WHERE token=?", [token])
            .await?;
        return Ok(None);
    }
    let Some(user) = db::first(
        &connection,
        "SELECT u.*, n.username FROM auth_users u LEFT JOIN auth_usernames n ON n.user_id=u.id WHERE u.id=?",
        vec![row["userId"].clone()],
    )
    .await?
    else {
        return Ok(None);
    };
    for field in ["createdAt", "updatedAt", "expiresAt"] {
        row[field] = iso(&row[field]);
    }
    Ok(Some(json!({"session": row, "user": user_json(user)})))
}

pub async fn require_user(state: &AppState, headers: &HeaderMap) -> AppResult<Value> {
    let session = session(state, headers)
        .await?
        .filter(|session| session["user"]["emailVerified"] == true)
        .ok_or_else(|| AppError::new(401, "Hesabınızla giriş yapın."))?;
    Ok(session["user"].clone())
}

fn callback(state: &AppState, value: Option<&str>, default: &str) -> AppResult<String> {
    let value = value.unwrap_or(default);
    let base = url::Url::parse(&state.config.origin).map_err(AppError::internal)?;
    let url = base
        .join(value)
        .map_err(|_| AppError::new(400, "Geçersiz dönüş adresi."))?;
    if !crate::same_origin(
        &url.origin().ascii_serialization(),
        &base.origin().ascii_serialization(),
    ) || !url.username().is_empty()
        || url.password().is_some()
    {
        return Err(AppError::new(403, "Bu dönüş adresine izin verilmiyor."));
    }
    Ok(url.into())
}

async fn email_limit(
    state: &AppState,
    email: &str,
    headers: &HeaderMap,
    route: &str,
) -> AppResult<Option<Response>> {
    if matches!(state.config.mail, mail::MailMode::Local) {
        return Ok(None);
    }
    let connection = state.db.lock().await;
    let timestamp = now();
    let key = hash(&format!("{}:{}", state.config.rate_limit_salt, email));
    let tx = connection
        .transaction_with_behavior(libsql::TransactionBehavior::Immediate)
        .await?;
    let mut sends = tx.query("SELECT sent_at FROM auth_email_sends WHERE email_hash=? AND sent_at>? ORDER BY sent_at", libsql::params![key.clone(), timestamp - 3600000]).await?;
    let mut times = Vec::new();
    while let Some(row) = sends.next().await? {
        times.push(row.get::<i64>(0)?);
    }
    drop(sends);
    let retry = if times.len() >= 5 {
        Some((times[0] + 3600000 - timestamp + 999) / 1000)
    } else {
        times
            .last()
            .filter(|last| timestamp - **last < 60000)
            .map(|last| (last + 60000 - timestamp + 999) / 1000)
    };
    if let Some(retry) = retry {
        tx.rollback().await?;
        let mut response = provider_error(429, "EMAIL_RATE_LIMITED", "Too many emails");
        *response.body_mut() = axum::body::Body::from(
            json!({"code":"EMAIL_RATE_LIMITED","message":"Too many emails","retryAfter":retry})
                .to_string(),
        );
        response.headers_mut().insert(
            "x-retry-after",
            HeaderValue::from_str(&retry.to_string()).unwrap(),
        );
        return Ok(Some(response));
    }
    // Only operator-trusted proxies may supply the IP used for auth limits.
    let ip = if state.config.trust_proxy {
        header(headers, "x-real-ip")
            .or_else(|| header(headers, "cf-connecting-ip"))
            .or_else(|| header(headers, "x-forwarded-for"))
            .unwrap_or("unavailable")
            .split(',')
            .next()
            .unwrap_or("")
    } else {
        "unavailable"
    };
    let ip_key = hash(&format!(
        "{}:{ip}:{route}:{}",
        state.config.rate_limit_salt,
        timestamp / 3600000
    ));
    let mut count = tx.query("INSERT INTO auth_rate_limits (id,key,count,lastRequest) VALUES (?,?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1,lastRequest=excluded.lastRequest RETURNING count", libsql::params![ip_key.clone(), ip_key, timestamp]).await?;
    let exceeded = count
        .next()
        .await?
        .is_some_and(|row| row.get::<i64>(0).unwrap_or(11) > 10);
    while count.next().await?.is_some() {}
    drop(count);
    if exceeded {
        tx.commit().await?;
        return Ok(Some(provider_error(
            429,
            "TOO_MANY_REQUESTS",
            "Too many requests",
        )));
    }
    tx.execute(
        "INSERT INTO auth_email_sends (email_hash,sent_at) VALUES (?,?)",
        libsql::params![key, timestamp],
    )
    .await?;
    tx.execute(
        "DELETE FROM auth_email_sends WHERE sent_at < ?",
        [timestamp - 3600000],
    )
    .await?;
    tx.commit().await?;
    Ok(None)
}

#[derive(Serialize, Deserialize)]
struct Verification {
    email: String,
    exp: usize,
}

async fn send_verification(state: &AppState, email: &str, destination: &str) -> AppResult<()> {
    let token = encode(
        &Header::new(Algorithm::HS256),
        &Verification {
            email: email.into(),
            exp: (now() / 1000 + 3600) as usize,
        },
        &EncodingKey::from_secret(state.config.auth_secret.as_bytes()),
    )
    .map_err(AppError::internal)?;
    let mut url = url::Url::parse(&format!("{}/api/auth/verify-email", state.config.origin))
        .map_err(AppError::internal)?;
    url.query_pairs_mut()
        .append_pair("token", &token)
        .append_pair("callbackURL", destination);
    mail::send(
        state,
        email,
        "Avlu - E-posta adresini doğrula",
        format!("E-posta adresini doğrula:\n\n{url}"),
        Some(url.as_str()),
    )
    .await
}

pub async fn post(
    State(state): State<AppState>,
    Path(route): Path<String>,
    request: Request,
) -> AppResult<Response> {
    if state.config.auth_secret.len() < 32 {
        return Err(AppError::new(503, "Oturum yapılandırması eksik."));
    }
    let headers = request.headers().clone();
    check_origin(&headers, &state.config)?;
    let bytes = match to_bytes(request.into_body(), 256 * 1024).await {
        Ok(bytes) => bytes,
        Err(_) => return Ok(StatusCode::PAYLOAD_TOO_LARGE.into_response()),
    };
    if !header(&headers, "content-type").is_some_and(|value| value.starts_with("application/json"))
    {
        return Ok(provider_error(
            415,
            "INVALID_CONTENT_TYPE",
            "Invalid content type",
        ));
    }
    let body: Value =
        serde_json::from_slice(&bytes).map_err(|_| AppError::new(400, "İstek okunamadı."))?;
    if !body.is_object() {
        return Err(AppError::new(400, "İstek okunamadı."));
    }
    let email = body["email"].as_str().unwrap_or("").trim().to_lowercase();
    let password = body["password"].as_str().unwrap_or("");
    if !matches!(state.config.mail, mail::MailMode::Local) {
        let ip = if state.config.trust_proxy {
            header(&headers, "x-real-ip")
                .or_else(|| header(&headers, "x-forwarded-for"))
                .unwrap_or("unavailable")
                .split(',')
                .next()
                .unwrap_or("")
        } else {
            "unavailable"
        };
        let timestamp = now();
        let key = hash(&format!(
            "auth:{}:{ip}:{}",
            state.config.rate_limit_salt,
            timestamp / 10000
        ));
        let c = state.db.lock().await;
        let counter=db::first(&c,"INSERT INTO rate_limits (key,hits,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET hits=hits+1 RETURNING hits",vec![json!(key),json!(timestamp+10000)]).await?;
        if counter.is_some_and(|row| row["hits"].as_i64().unwrap_or(101) > 100) {
            return Ok(provider_error(
                429,
                "TOO_MANY_REQUESTS",
                "Too many requests",
            ));
        }
        c.execute("DELETE FROM rate_limits WHERE expires_at < ?", [timestamp])
            .await?;
    }
    let sends_email = [
        "sign-up/email",
        "send-verification-email",
        "request-password-reset",
    ]
    .contains(&route.as_str());
    if sends_email {
        if matches!(state.config.mail, mail::MailMode::Disabled) {
            return Ok(provider_error(
                503,
                "EMAIL_PROVIDER_UNCONFIGURED",
                "E-posta gönderimi henüz yapılandırılmadı.",
            ));
        }
        if !email.split_once('@').is_some_and(|(local, domain)| {
            !local.is_empty()
                && domain.contains('.')
                && !domain.contains('@')
                && !domain.starts_with('.')
                && !domain.ends_with('.')
        }) || email.len() > 254
            || email.contains(char::is_whitespace)
        {
            return Ok(provider_error(400, "INVALID_EMAIL", "Invalid email"));
        }
        if let Some(response) = email_limit(&state, &email, &headers, &route).await? {
            return Ok(response);
        }
    }
    match route.as_str() {
        "local-mail" => {
            // Development mailbox: never expose action tokens on public origins or SMTP mode.
            let origin = url::Url::parse(&state.config.origin).map_err(AppError::internal)?;
            if !matches!(state.config.mail, mail::MailMode::Local)
                || !matches!(origin.host_str(), Some("127.0.0.1" | "localhost"))
            {
                return Err(AppError::new(404, "Bulunamadı."));
            }
            let c = state.db.lock().await;
            c.execute("CREATE TABLE IF NOT EXISTS local_mail (email TEXT PRIMARY KEY NOT NULL,url TEXT NOT NULL,created_at INTEGER NOT NULL)", ()).await?;
            let row = db::first(
                &c,
                "SELECT url FROM local_mail WHERE email=? AND created_at>?",
                vec![json!(email), json!(now() - 3600000)],
            )
            .await?;
            let url = row.map(|row| row["url"].clone()).filter(|value| {
                let url = value.as_str().unwrap_or("");
                match body["kind"].as_str() {
                    Some("reset") => url.contains("/api/auth/reset-password/"),
                    Some("verify") => url.contains("/api/auth/verify-email?"),
                    _ => true,
                }
            });
            Ok(json_response(
                json!({"local":true,"url":url}),
                StatusCode::OK,
            ))
        }
        "sign-up/email" => {
            if let Some(response) = password_policy_error(password) {
                return Ok(response);
            }
            let username = body["username"]
                .as_str()
                .unwrap_or("")
                .trim()
                .to_ascii_lowercase();
            if !valid_username(&username) {
                return Ok(provider_error(400, "INVALID_USERNAME", "Invalid username"));
            }
            let name = body["name"].as_str().unwrap_or("").trim();
            if name.is_empty() || name.encode_utf16().count() > 80 {
                return Err(AppError::new(400, "Ad: 1–80 karakter girin."));
            }
            let destination = callback(&state, body["callbackURL"].as_str(), "/giris?verified=1")?;
            let existing = {
                let c = state.db.lock().await;
                db::first(
                    &c,
                    "SELECT * FROM auth_users WHERE email=?",
                    vec![json!(email)],
                )
                .await?
            };
            if existing.is_some() {
                // Preserve the generic success shape without disclosing existing IDs.
                let timestamp = now();
                return Ok(json_response(
                    json!({"token":null,"user":{"id":random_token(16)?,"name":name,"email":email,"emailVerified":false,"image":null,"createdAt":iso(&json!(timestamp)),"updatedAt":iso(&json!(timestamp))}}),
                    StatusCode::OK,
                ));
            }
            let encoded = password_hash(&state, password.to_owned(), random_token(16)?).await?;
            let id = random_token(16)?;
            let timestamp = now();
            {
                let c = state.db.lock().await;
                let tx = c
                    .transaction_with_behavior(libsql::TransactionBehavior::Immediate)
                    .await?;
                if db::first(
                    &tx,
                    "SELECT user_id FROM auth_usernames WHERE username=?",
                    vec![json!(username)],
                )
                .await?
                .is_some()
                {
                    tx.rollback().await?;
                    return Ok(provider_error(400, "USERNAME_TAKEN", "Username is taken"));
                }
                tx.execute("INSERT INTO auth_users (id,name,email,emailVerified,createdAt,updatedAt) VALUES (?,?,?,0,?,?)",libsql::params![id.clone(),name,email.clone(),timestamp,timestamp]).await?;
                tx.execute(
                    "INSERT INTO auth_usernames (username,user_id) VALUES (?,?)",
                    libsql::params![username, id.clone()],
                )
                .await?;
                tx.execute("INSERT INTO auth_accounts (id,accountId,providerId,userId,password,createdAt,updatedAt) VALUES (?,?,'credential',?,?,?,?)",libsql::params![random_token(16)?,id.clone(),id.clone(),encoded,timestamp,timestamp]).await?;
                tx.commit().await?;
            }
            send_verification(&state, &email, &destination).await?;
            let user = {
                let c = state.db.lock().await;
                db::first(&c, "SELECT * FROM auth_users WHERE id=?", vec![json!(id)])
                    .await?
                    .unwrap()
            };
            Ok(json_response(
                json!({"token":null,"user":user_json(user)}),
                StatusCode::OK,
            ))
        }
        "sign-in/email" | "sign-in/username" => {
            let identifier = if route == "sign-in/username" {
                body["username"]
                    .as_str()
                    .unwrap_or("")
                    .trim()
                    .to_ascii_lowercase()
            } else {
                email.clone()
            };
            if password.len() > 512 {
                return Ok(provider_error(
                    401,
                    "INVALID_EMAIL_OR_PASSWORD",
                    "Invalid email or password",
                ));
            }
            let row = {
                let c = state.db.lock().await;
                db::first(&c,"SELECT a.password,u.*,n.username FROM auth_users u JOIN auth_accounts a ON a.userId=u.id AND a.providerId='credential' LEFT JOIN auth_usernames n ON n.user_id=u.id WHERE (u.email=? AND ?='sign-in/email') OR (u.id=(SELECT user_id FROM auth_usernames WHERE username=?) AND ?='sign-in/username')",vec![json!(identifier),json!(route),json!(identifier),json!(route)]).await?
            };
            let stored = row
                .as_ref()
                .and_then(|row| row["password"].as_str())
                .unwrap_or("00000000000000000000000000000000:invalid");
            let salt = stored.split_once(':').map(|pair| pair.0).unwrap_or("");
            let calculated = password_hash(&state, password.to_owned(), salt.to_owned()).await?;
            if row.is_none() || !bool::from(calculated.as_bytes().ct_eq(stored.as_bytes())) {
                return Ok(provider_error(
                    401,
                    "INVALID_EMAIL_OR_PASSWORD",
                    "Invalid email or password",
                ));
            }
            let mut user = row.unwrap();
            user.as_object_mut().unwrap().remove("password");
            if user["emailVerified"] != 1 {
                return Ok(provider_error(
                    403,
                    "EMAIL_NOT_VERIFIED",
                    "Email not verified",
                ));
            }
            let destination = body["callbackURL"]
                .as_str()
                .map(|value| callback(&state, Some(value), "/"))
                .transpose()?;
            let remember = body["rememberMe"] != false;
            let lifetime = if remember { 3600000 } else { 86400000 };
            let timestamp = now();
            let token = random_token(24)?;
            {
                let c = state.db.lock().await;
                c.execute("INSERT INTO auth_sessions (id,expiresAt,token,createdAt,updatedAt,ipAddress,userAgent,userId) VALUES (?,?,?,?,?,NULL,?,?)",libsql::params![random_token(16)?,timestamp+lifetime,token.clone(),timestamp,timestamp,header(&headers,"user-agent"),user["id"].as_str().unwrap_or("")]).await?;
            }
            let mut response = json_response(
                json!({"redirect":destination.is_some(),"token":token,"url":destination,"user":user_json(user)}),
                StatusCode::OK,
            );
            set_cookie(
                &state,
                &mut response,
                "session_token",
                &token,
                if remember { Some(3600) } else { None },
            );
            if !remember {
                set_cookie(&state, &mut response, "dont_remember", "true", None);
            } else if signed_cookie(&state, &headers, "dont_remember").is_some() {
                set_cookie(&state, &mut response, "dont_remember", "", Some(0));
            }
            Ok(response)
        }
        "set-username" => {
            let user = require_user(&state, &headers).await?;
            let username = body["username"]
                .as_str()
                .unwrap_or("")
                .trim()
                .to_ascii_lowercase();
            if !valid_username(&username) {
                return Ok(provider_error(400, "INVALID_USERNAME", "Invalid username"));
            }
            let c = state.db.lock().await;
            let tx = c
                .transaction_with_behavior(libsql::TransactionBehavior::Immediate)
                .await?;
            if let Some(existing) = db::first(
                &tx,
                "SELECT username FROM auth_usernames WHERE user_id=?",
                vec![user["id"].clone()],
            )
            .await?
            {
                tx.rollback().await?;
                return Ok(if existing["username"] == username {
                    json_response(json!({"username":username}), StatusCode::OK)
                } else {
                    provider_error(400, "USERNAME_ALREADY_SET", "Username already set")
                });
            }
            if db::first(
                &tx,
                "SELECT user_id FROM auth_usernames WHERE username=?",
                vec![json!(username)],
            )
            .await?
            .is_some()
            {
                tx.rollback().await?;
                return Ok(provider_error(400, "USERNAME_TAKEN", "Username is taken"));
            }
            tx.execute(
                "INSERT INTO auth_usernames (username,user_id) VALUES (?,?)",
                libsql::params![username.clone(), user["id"].as_str().unwrap_or("")],
            )
            .await?;
            tx.commit().await?;
            Ok(json_response(json!({"username":username}), StatusCode::OK))
        }
        "sign-out" => {
            if let Some(token) = signed_cookie(&state, &headers, "session_token") {
                let c = state.db.lock().await;
                c.execute("DELETE FROM auth_sessions WHERE token=?", [token])
                    .await?;
            }
            let mut response = json_response(json!({"success":true}), StatusCode::OK);
            for suffix in ["session_token", "dont_remember"] {
                set_cookie(&state, &mut response, suffix, "", Some(0));
            }
            Ok(response)
        }
        "send-verification-email" => {
            let destination = callback(&state, body["callbackURL"].as_str(), "/giris?verified=1")?;
            let user = {
                let c = state.db.lock().await;
                db::first(
                    &c,
                    "SELECT * FROM auth_users WHERE email=?",
                    vec![json!(email)],
                )
                .await?
            };
            if user.is_some_and(|user| user["emailVerified"] == 0) {
                send_verification(&state, &email, &destination).await?;
            }
            Ok(json_response(json!({"status":true}), StatusCode::OK))
        }
        "request-password-reset" => {
            let destination = callback(&state, body["redirectTo"].as_str(), "/parola-sifirla")?;
            let user = {
                let c = state.db.lock().await;
                db::first(
                    &c,
                    "SELECT id FROM auth_users WHERE email=?",
                    vec![json!(email)],
                )
                .await?
            };
            if let Some(user) = user {
                let token = random_token(24)?;
                let timestamp = now();
                {
                    let c = state.db.lock().await;
                    c.execute("INSERT INTO auth_verifications (id,identifier,value,expiresAt,createdAt,updatedAt) VALUES (?,?,?,?,?,?)",libsql::params![random_token(16)?,format!("reset-password:{token}"),user["id"].as_str().unwrap_or(""),timestamp+3600000,timestamp,timestamp]).await?;
                }
                let mut url = url::Url::parse(&format!(
                    "{}/api/auth/reset-password/{token}",
                    state.config.origin
                ))
                .map_err(AppError::internal)?;
                url.query_pairs_mut()
                    .append_pair("callbackURL", &destination);
                mail::send(
                    &state,
                    &email,
                    "Avlu - Parola sıfırlama",
                    format!("Parolanı sıfırla:\n\n{url}"),
                    Some(url.as_str()),
                )
                .await?;
            }
            Ok(json_response(
                json!({"status":true,"message":"If this email exists, check your email for the reset link"}),
                StatusCode::OK,
            ))
        }
        "reset-password" => {
            let token = body["token"].as_str().unwrap_or("");
            let password = body["newPassword"].as_str().unwrap_or("");
            if let Some(response) = password_policy_error(password) {
                return Ok(response);
            }
            if token.len() > 256 {
                return Ok(provider_error(
                    400,
                    "INVALID_TOKEN",
                    "Invalid token or password",
                ));
            }
            let encoded = password_hash(&state, password.to_owned(), random_token(16)?).await?;
            let c = state.db.lock().await;
            let tx = c
                .transaction_with_behavior(libsql::TransactionBehavior::Immediate)
                .await?;
            let mut rows=tx.query("DELETE FROM auth_verifications WHERE identifier=? AND expiresAt>? RETURNING value",libsql::params![format!("reset-password:{token}"),now()]).await?;
            let Some(row) = rows.next().await? else {
                tx.rollback().await?;
                return Ok(provider_error(400, "INVALID_TOKEN", "Invalid token"));
            };
            let user_id = row.get::<String>(0)?;
            // Finish RETURNING before COMMIT (SQLite rejects active writes).
            while rows.next().await?.is_some() {}
            drop(rows);
            tx.execute("UPDATE auth_accounts SET password=?,updatedAt=? WHERE userId=? AND providerId='credential'",libsql::params![encoded,now(),user_id.clone()]).await?;
            tx.execute("DELETE FROM auth_sessions WHERE userId=?", [user_id])
                .await?;
            tx.commit().await?;
            Ok(json_response(json!({"status":true}), StatusCode::OK))
        }
        _ => Err(AppError::new(404, "Bulunamadı.")),
    }
}

pub async fn get(
    State(state): State<AppState>,
    Path(route): Path<String>,
    Query(query): Query<HashMap<String, String>>,
    headers: HeaderMap,
) -> AppResult<Response> {
    if state.config.auth_secret.len() < 32 {
        return Err(AppError::new(503, "Oturum yapılandırması eksik."));
    }
    match route.as_str() {
        "get-session" => {
            let session = session(&state, &headers).await?;
            let mut response =
                json_response(session.clone().unwrap_or(Value::Null), StatusCode::OK);
            if session.is_none() && header(&headers, "cookie").is_some() {
                set_cookie(&state, &mut response, "session_token", "", Some(0));
            }
            Ok(response)
        }
        "verify-email" => {
            let token = query.get("token").map(String::as_str).unwrap_or("");
            let mut validation = Validation::new(Algorithm::HS256);
            validation.leeway = 0;
            let verified = decode::<Verification>(
                token,
                &DecodingKey::from_secret(state.config.auth_secret.as_bytes()),
                &validation,
            );
            if let Ok(data) = verified {
                let c = state.db.lock().await;
                c.execute(
                    "UPDATE auth_users SET emailVerified=1,updatedAt=? WHERE email=?",
                    libsql::params![now(), data.claims.email],
                )
                .await?;
            } else {
                if let Some(destination) = query.get("callbackURL") {
                    let mut url = url::Url::parse(&callback(&state, Some(destination), "/giris")?)
                        .map_err(AppError::internal)?;
                    url.query_pairs_mut().append_pair("error", "INVALID_TOKEN");
                    return Ok(redirect(url.as_str()));
                }
                return Ok(provider_error(401, "INVALID_TOKEN", "Invalid token"));
            }
            if let Some(destination) = query.get("callbackURL") {
                let destination = callback(&state, Some(destination), "/giris?verified=1")?;
                return Ok(redirect(&destination));
            }
            Ok(json_response(
                json!({"status":true,"user":null}),
                StatusCode::OK,
            ))
        }
        _ if route.starts_with("reset-password/") => {
            let token = route.trim_start_matches("reset-password/");
            let destination = callback(
                &state,
                query.get("callbackURL").map(String::as_str),
                "/parola-sifirla",
            )?;
            let found = {
                let c = state.db.lock().await;
                db::first(
                    &c,
                    "SELECT id FROM auth_verifications WHERE identifier=? AND expiresAt>?",
                    vec![json!(format!("reset-password:{token}")), json!(now())],
                )
                .await?
                .is_some()
            };
            let mut url = url::Url::parse(&destination).map_err(AppError::internal)?;
            if found {
                url.query_pairs_mut().append_pair("token", token);
            } else {
                url.query_pairs_mut().append_pair("error", "INVALID_TOKEN");
            }
            Ok(redirect(url.as_str()))
        }
        _ => Err(AppError::new(404, "Bulunamadı.")),
    }
}
