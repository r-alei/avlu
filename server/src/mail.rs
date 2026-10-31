use crate::{AppError, AppResult, AppState, now};
use lettre::{
    AsyncSmtpTransport, AsyncTransport, Message, Tokio1Executor,
    transport::smtp::authentication::Credentials,
};
use std::{env, sync::Arc, time::Duration};

#[derive(Clone)]
pub enum MailMode {
    Local,
    Disabled,
    Smtp {
        transport: Arc<AsyncSmtpTransport<Tokio1Executor>>,
        from: String,
    },
}

impl MailMode {
    pub fn from_env(origin: &url::Url) -> Result<Self, Box<dyn std::error::Error>> {
        if origin
            .host_str()
            .is_some_and(|host| host == "127.0.0.1" || host == "localhost")
        {
            return Ok(Self::Local);
        }
        let host = env::var("SMTP_HOST").unwrap_or_default();
        let user = env::var("SMTP_USER").unwrap_or_default();
        let pass = env::var("SMTP_PASS").unwrap_or_default();
        if host.is_empty() || user.is_empty() || pass.is_empty() {
            return Ok(Self::Disabled);
        }
        let port: u16 = env::var("SMTP_PORT")
            .unwrap_or_else(|_| "465".into())
            .parse()?;
        let builder = if port == 465 {
            AsyncSmtpTransport::<Tokio1Executor>::relay(&host)?
        } else {
            AsyncSmtpTransport::<Tokio1Executor>::starttls_relay(&host)?
        };
        let transport = builder
            .port(port)
            .credentials(Credentials::new(user.clone(), pass))
            .timeout(Some(Duration::from_secs(20)))
            .build();
        let from = env::var("MAIL_FROM").unwrap_or_else(|_| format!("Avlu <{user}>"));
        Ok(Self::Smtp {
            transport: Arc::new(transport),
            from,
        })
    }
}

pub async fn send(
    state: &AppState,
    email: &str,
    subject: &str,
    text: String,
    action_url: Option<&str>,
) -> AppResult<()> {
    match &state.config.mail {
        MailMode::Local => {
            if let Some(url) = action_url {
                let connection = state.db.lock().await;
                connection.execute("CREATE TABLE IF NOT EXISTS local_mail (email TEXT PRIMARY KEY NOT NULL,url TEXT NOT NULL,created_at INTEGER NOT NULL)", ()).await?;
                connection.execute("INSERT INTO local_mail (email,url,created_at) VALUES (?,?,?) ON CONFLICT(email) DO UPDATE SET url=excluded.url,created_at=excluded.created_at", libsql::params![email, url, now()]).await?;
            }
            Ok(())
        }
        MailMode::Disabled => Err(AppError::new(
            503,
            "E-posta gönderimi henüz yapılandırılmadı.",
        )),
        MailMode::Smtp { transport, from } => {
            let message = Message::builder()
                .from(from.parse().map_err(AppError::internal)?)
                .to(email.parse().map_err(AppError::internal)?)
                .subject(subject)
                .body(text)
                .map_err(AppError::internal)?;
            transport.send(message).await.map_err(|_| {
                AppError::new(503, "E-posta gönderilemedi. Biraz sonra tekrar deneyin.")
            })?;
            Ok(())
        }
    }
}

pub async fn notify_feedback(
    state: AppState,
    cafe: serde_json::Value,
    category: String,
    message: String,
    table: Option<i64>,
) {
    if !matches!(state.config.mail, MailMode::Smtp { .. }) {
        return;
    }
    let recipients = {
        let c = state.db.lock().await;
        crate::db::rows(&c, "SELECT DISTINCT lower(COALESCE(NULLIF(u.email,''),m.email)) AS email FROM memberships m LEFT JOIN auth_users u ON u.id=m.user_id WHERE m.organization_id=? AND (m.scope='*' OR m.scope=?)", vec![cafe["organizationId"].clone(), cafe["id"].clone()]).await
    };
    let Ok(recipients) = recipients else {
        tracing::error!("notification recipient lookup failed");
        return;
    };
    let url = format!(
        "{}/isletme?sube={}",
        state.config.origin,
        cafe["id"].as_str().unwrap_or("")
    );
    let subject = format!(
        "Yeni bildirim · {} · {category}",
        cafe["branch"].as_str().unwrap_or("")
    );
    let text = format!(
        "{} · {}\n{}\n\n{message}\n\nYanıtlamak için: {url}",
        cafe["name"].as_str().unwrap_or(""),
        cafe["branch"].as_str().unwrap_or(""),
        table
            .map(|n| format!("Masa {n}"))
            .unwrap_or_else(|| "Masa paylaşılmadı".into())
    );
    for row in recipients {
        if let Some(email) = row["email"].as_str()
            && let Err(_error) = send(&state, email, &subject, text.clone(), None).await
        {
            tracing::error!("feedback notification delivery failed");
        }
    }
}
