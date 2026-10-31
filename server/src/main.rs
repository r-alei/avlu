use avlu_server::{AppState, Config, db::Db, router};
use std::{env, sync::Arc};

fn setting(name: &str, default: &str) -> String {
    env::var(name)
        .ok()
        .filter(|value| !value.trim().is_empty())
        .unwrap_or_else(|| default.into())
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    tracing_subscriber::fmt()
        .with_env_filter(tracing_subscriber::EnvFilter::from_default_env())
        .init();
    let port = setting("PORT", "5174");
    let host = setting("HOST", "127.0.0.1");
    let origin = env::var("AUTH_ORIGIN")
        .ok()
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| format!("http://127.0.0.1:{port}"));
    let parsed = url::Url::parse(&origin)?;
    if parsed.origin().ascii_serialization() != origin
        || !["http", "https"].contains(&parsed.scheme())
    {
        return Err("AUTH_ORIGIN must be an HTTP(S) origin without a path".into());
    }
    let db = match env::var("TURSO_DATABASE_URL")
        .ok()
        .filter(|value| !value.is_empty())
    {
        Some(url) => Db::remote(url, env::var("TURSO_AUTH_TOKEN").unwrap_or_default()).await,
        None => Db::local(&setting("AVLU_DB_PATH", "data/avlu-rust.sqlite")).await,
    }
    .map_err(|error| error.message)?;
    db.migrate().await.map_err(|error| error.message)?;
    db.backfill().await.map_err(|error| error.message)?;
    db.update_default_theme()
        .await
        .map_err(|error| error.message)?;
    if env::var("TURSO_DATABASE_URL")
        .unwrap_or_default()
        .is_empty()
        && let Some(dir) = env::var("AVLU_BACKUP_DIR")
            .ok()
            .filter(|value| !value.is_empty())
    {
        let backup_db = db.clone();
        tokio::spawn(async move {
            let mut interval = tokio::time::interval(std::time::Duration::from_secs(3600));
            loop {
                interval.tick().await;
                if avlu_server::backup::run(&backup_db, std::path::Path::new(&dir))
                    .await
                    .is_err()
                {
                    tracing::error!("database backup failed");
                }
            }
        });
    }
    let salt = env::var("RATE_LIMIT_SALT").unwrap_or_default();
    if parsed
        .host_str()
        .is_some_and(|host| host != "127.0.0.1" && host != "localhost")
        && salt.len() < 16
    {
        return Err("RATE_LIMIT_SALT must contain at least 16 characters on public origins".into());
    }
    let state = AppState {
        db,
        config: Arc::new(Config {
            origin,
            rate_limit_salt: if salt.is_empty() {
                "local-preview".into()
            } else {
                salt
            },
            uploads_path: setting("AVLU_UPLOADS_PATH", "data/uploads").into(),
            trust_proxy: env::var("TRUST_PROXY").is_ok_and(|value| value == "1"),
            auth_secret: env::var("AUTH_SECRET").unwrap_or_default(),
            admin_email: env::var("ADMIN_EMAIL").unwrap_or_default(),
            mail: avlu_server::mail::MailMode::from_env(&parsed)?,
            password_slots: Arc::new(tokio::sync::Semaphore::new(2)),
            static_dir: setting("AVLU_STATIC_DIR", "dist").into(),
        }),
    };
    let listener = tokio::net::TcpListener::bind(format!("{host}:{port}")).await?;
    println!("Avlu Rust listening on {}", listener.local_addr()?);
    axum::serve(listener, router(state))
        .with_graceful_shutdown(async {
            let _ = tokio::signal::ctrl_c().await;
        })
        .await?;
    Ok(())
}
