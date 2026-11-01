use crate::{AppError, AppResult, AppState, management, public};
use axum::{
    extract::{Request, State},
    http::{Method, StatusCode},
    response::{Html, IntoResponse, Response},
};
use serde_json::json;

pub async fn page(State(state): State<AppState>, request: Request) -> AppResult<Response> {
    if request.method() != Method::GET && request.method() != Method::HEAD {
        return Err(AppError::new(404, "Bulunamadı."));
    }
    let path = request.uri().path();
    let query: std::collections::HashMap<String, String> =
        url::form_urlencoded::parse(request.uri().query().unwrap_or("").as_bytes())
            .into_owned()
            .collect();
    let mut data = json!({});
    if path == management::PLATFORM_PATH {
        crate::auth::require_user(&state, request.headers())
            .await
            .map_err(|_| AppError::new(404, "Bulunamadı."))?;
        let response =
            management::bootstrap(State(state.clone()), request.headers().clone()).await?;
        let bytes = axum::body::to_bytes(response.into_body(), 1024 * 1024)
            .await
            .map_err(AppError::internal)?;
        let bootstrap: serde_json::Value =
            serde_json::from_slice(&bytes).map_err(AppError::internal)?;
        if bootstrap["platformPath"].is_null() {
            return Err(AppError::new(404, "Bulunamadı."));
        }
        data = json!({"page":"platform","bootstrap":bootstrap});
    } else if path.starts_with("/q/")
        || (path == "/" && query.get("qr").is_some_and(|v| !v.is_empty()))
    {
        let qr = path
            .strip_prefix("/q/")
            .or_else(|| query.get("qr").map(String::as_str))
            .unwrap_or("");
        data = json!({"qr":qr,"context":public::qr_context(&state,qr,None).await?,"bootstrap":{"user":null,"branches":[],"platformPath":null}});
    } else if ![
        "/",
        "/fiyatlar",
        "/takip",
        "/isletme",
        "/davet",
        "/giris",
        "/kayit",
        "/eposta-dogrulama",
        "/parola-sifirla",
        "/cikis",
    ]
    .contains(&path)
    {
        return Err(AppError::new(404, "Bulunamadı."));
    }
    let template = std::fs::read_to_string(state.config.static_dir.join("index.html"))
        .map_err(|_| AppError::new(503, "Arayüz derlenmedi. Önce npm run build:web çalıştırın."))?;
    let safe = data
        .to_string()
        .replace('<', "\\u003c")
        .replace('>', "\\u003e")
        .replace('&', "\\u0026");
    let html = template.replace(
        "<!--avlu-page-data-->",
        &format!("<script id=\"avlu-page-data\" type=\"application/json\">{safe}</script>"),
    );
    Ok((
        StatusCode::OK,
        [
            ("cache-control", "no-store"),
            ("referrer-policy", "no-referrer"),
            ("x-content-type-options", "nosniff"),
        ],
        Html(html),
    )
        .into_response())
}
