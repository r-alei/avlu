pub mod auth;
pub mod backup;
pub mod db;
mod images;
pub mod mail;
mod management;
mod public;
mod web;

use axum::{
    Json, Router,
    body::to_bytes,
    extract::{Request, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    routing::get,
};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use std::{
    sync::Arc,
    time::{SystemTime, UNIX_EPOCH},
};

pub type AppResult<T> = Result<T, AppError>;

#[derive(Debug)]
pub struct AppError {
    pub status: StatusCode,
    pub message: String,
}

impl AppError {
    pub fn new(status: u16, message: impl Into<String>) -> Self {
        Self {
            status: StatusCode::from_u16(status).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR),
            message: message.into(),
        }
    }

    pub fn internal(error: impl std::fmt::Display) -> Self {
        // Avoid logging SQL parameters, customer messages or credentials.
        let _ = error;
        tracing::error!("internal operation failed");
        Self::new(500, "İşlem tamamlanamadı. Lütfen tekrar deneyin.")
    }
}

impl From<libsql::Error> for AppError {
    fn from(error: libsql::Error) -> Self {
        Self::internal(error)
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        json_response(json!({"error": self.message}), self.status)
    }
}

#[derive(Clone)]
pub struct AppState {
    pub db: db::Db,
    pub config: Arc<Config>,
}

#[derive(Clone)]
pub struct Config {
    pub origin: String,
    pub rate_limit_salt: String,
    pub uploads_path: std::path::PathBuf,
    // Proxy-provided addresses are only trusted when the operator enables it.
    pub trust_proxy: bool,
    pub auth_secret: String,
    pub admin_email: String,
    pub mail: mail::MailMode,
    pub password_slots: Arc<tokio::sync::Semaphore>,
    pub static_dir: std::path::PathBuf,
}

impl Config {
    pub fn local(origin: String) -> Self {
        Self {
            origin,
            rate_limit_salt: "local-preview".into(),
            uploads_path: "data/uploads".into(),
            trust_proxy: false,
            auth_secret: String::new(),
            admin_email: String::new(),
            mail: mail::MailMode::Local,
            password_slots: Arc::new(tokio::sync::Semaphore::new(2)),
            static_dir: "dist".into(),
        }
    }
}

pub fn router(state: AppState) -> Router {
    let assets = tower_http::services::ServeDir::new(state.config.static_dir.join("assets"));
    Router::new()
        .nest_service("/assets", assets)
        .route(
            "/avlu-icon.svg",
            get(|| async {
                (
                    [("content-type", "image/svg+xml")],
                    include_str!("../../public/avlu-icon.svg"),
                )
            }),
        )
        .route("/healthz", get(|| async { Json(json!({"ok": true})) }))
        .route("/api/context", get(public::context))
        .route("/api/feedback", get(public::tracking).post(public::submit))
        .route(
            "/api/logo/{organization_id}",
            get(public::logo).post(management::upload_logo),
        )
        .route("/api/bootstrap", get(management::bootstrap))
        .route(
            "/api/admin/feedback",
            get(management::handle).patch(management::handle),
        )
        .route(
            "/api/admin/qr",
            get(management::handle).post(management::handle),
        )
        .route(
            "/api/platform/organizations",
            get(management::handle)
                .post(management::handle)
                .patch(management::handle),
        )
        .route(
            "/api/platform/branches",
            axum::routing::post(management::handle),
        )
        .route(
            "/api/platform/plan",
            axum::routing::patch(management::handle),
        )
        .route(
            "/api/organizations",
            axum::routing::post(management::handle),
        )
        .route(
            "/api/invitations",
            axum::routing::post(management::handle).patch(management::handle),
        )
        .route(
            "/api/team",
            get(management::handle).delete(management::handle),
        )
        .route("/api/auth/{*path}", get(auth::get).post(auth::post))
        .fallback(web::page)
        .with_state(state)
}

pub fn now() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as i64
}

pub fn random_token(bytes: usize) -> AppResult<String> {
    let mut output = vec![0_u8; bytes];
    getrandom::fill(&mut output).map_err(AppError::internal)?;
    Ok(hex::encode(output))
}

pub fn hash(value: &str) -> String {
    hex::encode(Sha256::digest(value.as_bytes()))
}

pub fn is_hex(value: &str, length: usize) -> bool {
    value.len() == length
        && value
            .bytes()
            .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}

pub fn header<'a>(headers: &'a HeaderMap, name: &str) -> Option<&'a str> {
    headers.get(name).and_then(|value| value.to_str().ok())
}

pub fn same_origin(actual: &str, expected: &str) -> bool {
    if actual == expected {
        return true;
    }
    let (Ok(actual_url), Ok(expected_url)) = (url::Url::parse(actual), url::Url::parse(expected))
    else {
        return false;
    };
    let loopback = |url: &url::Url| matches!(url.host_str(), Some("localhost" | "127.0.0.1"));
    actual_url.origin().ascii_serialization() == actual
        && expected_url.origin().ascii_serialization() == expected
        && actual_url.username().is_empty()
        && actual_url.password().is_none()
        && loopback(&actual_url)
        && loopback(&expected_url)
        && actual_url.scheme() == expected_url.scheme()
        && matches!(actual_url.scheme(), "http" | "https")
        && actual_url.port_or_known_default() == expected_url.port_or_known_default()
}

pub fn check_origin(headers: &HeaderMap, config: &Config) -> AppResult<()> {
    if header(headers, "sec-fetch-site") == Some("cross-site")
        || header(headers, "origin").is_some_and(|origin| !same_origin(origin, &config.origin))
    {
        return Err(AppError::new(403, "Bu isteğe izin verilmiyor."));
    }
    Ok(())
}

pub async fn read_json(request: Request, config: &Config) -> AppResult<Value> {
    check_origin(request.headers(), config)?;
    if !header(request.headers(), "content-type")
        .is_some_and(|value| value.starts_with("application/json"))
    {
        return Err(AppError::new(415, "Geçersiz istek biçimi."));
    }
    let bytes = to_bytes(request.into_body(), 8192)
        .await
        .map_err(|_| AppError::new(413, "Dosya veya istek çok büyük."))?;
    let body: Value =
        serde_json::from_slice(&bytes).map_err(|_| AppError::new(400, "İstek okunamadı."))?;
    if !body.is_object() {
        return Err(AppError::new(400, "İstek okunamadı."));
    }
    Ok(body)
}

pub fn json_response(value: Value, status: StatusCode) -> Response {
    (
        status,
        [
            ("cache-control", "no-store"),
            ("referrer-policy", "no-referrer"),
            ("x-content-type-options", "nosniff"),
        ],
        Json(value),
    )
        .into_response()
}

pub async fn branch_context(State(state): State<AppState>, id: &str) -> AppResult<Value> {
    let connection = state.db.lock().await;
    let mut row = db::first(&connection, "SELECT b.id,b.organization_id AS organizationId,o.name,b.name AS branch,o.slug AS organizationSlug,b.slug AS branchSlug,b.table_count AS tableCount,t.primary_color AS primaryColor,t.background_color AS backgroundColor,t.logo_key AS logoKey,t.updated_at AS brandUpdatedAt,(SELECT code FROM qr_links WHERE cafe_id=b.id ORDER BY table_number LIMIT 1) AS primaryQrCode FROM branches b JOIN organizations o ON o.id=b.organization_id JOIN branding t ON t.organization_id=o.id WHERE b.id=?", vec![json!(id)]).await?.ok_or_else(|| AppError::new(404, "Şube bulunamadı."))?;
    row["logoUrl"] = if row["logoKey"].is_string() {
        json!(format!(
            "/api/logo/{}?v={}",
            row["organizationId"].as_str().unwrap_or(""),
            row["brandUpdatedAt"]
        ))
    } else {
        Value::Null
    };
    row["customerPath"] = row["primaryQrCode"]
        .as_str()
        .map(|code| json!(format!("/q/{code}")))
        .unwrap_or(json!("/"));
    if let Some(object) = row.as_object_mut() {
        for key in ["logoKey", "brandUpdatedAt", "primaryQrCode"] {
            object.remove(key);
        }
    }
    Ok(row)
}
