use avlu_server::{
    AppState, Config,
    auth::password_hash,
    db::{self, Db},
    router,
};
use axum::{
    Router,
    body::{Body, to_bytes},
    http::{Request, StatusCode},
};
use serde_json::{Value, json};
use std::sync::Arc;
use tower::ServiceExt;

#[test]
fn loopback_origins_require_the_same_scheme_and_port() {
    use avlu_server::{check_origin, same_origin};
    let expected = "http://127.0.0.1:5174";
    assert!(same_origin("http://localhost:5174", expected));
    assert!(same_origin(expected, "http://localhost:5174"));
    for origin in [
        "http://localhost:5173",
        "https://localhost:5174",
        "http://localhost.evil:5174",
        "http://localhost:5174/",
        "http://user@localhost:5174",
        "null",
    ] {
        assert!(!same_origin(origin, expected), "accepted {origin}");
    }
    assert!(!same_origin(
        "http://localhost:5174",
        "https://avlu.example.com"
    ));
    let config = Config::local(expected.into());
    let mut headers = axum::http::HeaderMap::new();
    headers.insert("origin", "http://localhost:5174".parse().unwrap());
    assert!(check_origin(&headers, &config).is_ok());
    headers.insert("sec-fetch-site", "cross-site".parse().unwrap());
    assert!(check_origin(&headers, &config).is_err());
}

#[tokio::test]
async fn localhost_login_and_callback_pass_origin_checks() {
    let (_, app) = setup().await;
    let response = app.oneshot(Request::builder().method("POST")
        .uri("/api/auth/sign-in/email")
        .header("origin", "http://localhost:5174")
        .header("content-type", "application/json")
        .body(Body::from(json!({"email":"missing@example.test","password":"abcdef","callbackURL":"http://localhost:5174/isletme"}).to_string())).unwrap())
        .await.unwrap();
    assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
}

async fn setup() -> (AppState, Router) {
    let db = Db::local(":memory:").await.unwrap();
    db.migrate().await.unwrap();
    let mut config = Config::local("http://127.0.0.1:5174".into());
    config.auth_secret = "rust-test-secret-with-at-least-thirty-two-characters".into();
    let state = AppState {
        db,
        config: Arc::new(config),
    };
    (state.clone(), router(state))
}

#[tokio::test]
async fn local_mailbox_exposes_only_recent_links_in_local_mode() {
    let (state, app) = setup().await;
    let email = "mailbox@example.test";
    let empty = post(&app, "local-mail", json!({"email":email}), None).await;
    assert_eq!(empty.0, 200);
    assert!(empty.1["url"].is_null());
    assert_eq!(
        post(
            &app,
            "sign-up/email",
            json!({"name":"Mailbox","username":"mailbox","email":email,"password":"Cafe26"}),
            None
        )
        .await
        .0,
        200
    );
    let verification = post(&app, "local-mail", json!({"email":email}), None).await;
    assert!(
        verification.1["url"]
            .as_str()
            .unwrap()
            .contains("verify-email")
    );
    assert_eq!(
        post(&app, "request-password-reset", json!({"email":email}), None)
            .await
            .0,
        200
    );
    let reset = post(&app, "local-mail", json!({"email":email}), None).await;
    assert!(
        reset.1["url"]
            .as_str()
            .unwrap()
            .contains("/reset-password/")
    );
    {
        let c = state.db.lock().await;
        c.execute("UPDATE local_mail SET created_at=0", ())
            .await
            .unwrap();
    }
    assert!(
        post(&app, "local-mail", json!({"email":email}), None)
            .await
            .1["url"]
            .is_null()
    );
    for public_origin in [false, true] {
        let mut config = (*state.config).clone();
        if public_origin {
            config.origin = "https://avlu.example.com".into();
        } else {
            config.mail = avlu_server::mail::MailMode::Disabled;
        }
        let mut headers = axum::http::Request::builder()
            .method("POST")
            .uri("/api/auth/local-mail")
            .header("content-type", "application/json");
        headers = headers.header("origin", config.origin.clone());
        let protected = router(AppState {
            db: state.db.clone(),
            config: Arc::new(config),
        });
        let response = protected
            .oneshot(
                headers
                    .body(Body::from(json!({"email":email}).to_string()))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::NOT_FOUND);
    }
}

async fn post(
    app: &Router,
    route: &str,
    body: Value,
    cookie: Option<&str>,
) -> (StatusCode, Value, Vec<String>) {
    let mut request = Request::builder()
        .method("POST")
        .uri(format!("/api/auth/{route}"))
        .header("content-type", "application/json")
        .header("origin", "http://127.0.0.1:5174");
    if let Some(cookie) = cookie {
        request = request.header("cookie", cookie);
    }
    let response = app
        .clone()
        .oneshot(request.body(Body::from(body.to_string())).unwrap())
        .await
        .unwrap();
    let status = response.status();
    let cookies = response
        .headers()
        .get_all("set-cookie")
        .iter()
        .map(|value| value.to_str().unwrap().to_owned())
        .collect();
    let bytes = to_bytes(response.into_body(), 65536).await.unwrap();
    (status, serde_json::from_slice(&bytes).unwrap(), cookies)
}

async fn mail_url(state: &AppState, email: &str) -> String {
    let c = state.db.lock().await;
    db::first(
        &c,
        "SELECT url FROM local_mail WHERE email=?",
        vec![json!(email)],
    )
    .await
    .unwrap()
    .unwrap()["url"]
        .as_str()
        .unwrap()
        .to_owned()
}

async fn open(app: &Router, url: &str) -> axum::response::Response {
    let url = url::Url::parse(url).unwrap();
    let uri = format!("{}?{}", url.path(), url.query().unwrap_or(""));
    app.clone()
        .oneshot(Request::builder().uri(uri).body(Body::empty()).unwrap())
        .await
        .unwrap()
}

#[tokio::test]
async fn existing_node_password_hash_is_compatible_including_nfkc() {
    let (state, _) = setup().await;
    // Fixture produced by node:crypto using the installed Better Auth algorithm.
    let expected = "0123456789abcdef0123456789abcdef:d8fba31f2e6459d8b7c08bc1534ee444242502e984be6d46e975317cceedba9216d0f7577ccb00c9ef05c7a4bcc14bab6351146d73cc0853ecbabbdc19237702";
    let calculated = password_hash(
        &state,
        "Cafe\u{301}-Password-2026".into(),
        "0123456789abcdef0123456789abcdef".into(),
    )
    .await
    .unwrap();
    assert_eq!(calculated, expected);
}

#[tokio::test]
async fn registration_verification_login_reset_and_logout() {
    let (state, app) = setup().await;
    let email = "owner@example.test";
    let password = "Cafe26";
    let body = json!({"name":"Owner","username":"owner","email":email,"password":password,"callbackURL":"http://localhost:5174/giris?verified=1"});
    let mut too_short = body.clone();
    too_short["password"] = json!("Cafe2");
    let rejected = post(&app, "sign-up/email", too_short, None).await;
    assert_eq!(rejected.0, 400);
    assert_eq!(rejected.1["code"], "PASSWORD_TOO_SHORT");
    assert_eq!(post(&app, "sign-up/email", body, None).await.0, 200);
    assert_eq!(
        post(
            &app,
            "sign-in/email",
            json!({"email":email,"password":password}),
            None
        )
        .await
        .0,
        403
    );
    let verification = mail_url(&state, email).await;
    let response = open(&app, &verification).await;
    assert!(response.status().is_redirection());
    assert!(
        response.headers()["location"]
            .to_str()
            .unwrap()
            .ends_with("/giris?verified=1")
    );
    assert_eq!(
        post(
            &app,
            "sign-in/email",
            json!({"email":email,"password":"wrong"}),
            None
        )
        .await
        .0,
        401
    );
    let login = post(
        &app,
        "sign-in/email",
        json!({"email":email,"password":password,"callbackURL":"http://localhost:5174/isletme"}),
        None,
    )
    .await;
    assert_eq!(login.0, 200);
    let cookie = login.2[0].split(';').next().unwrap().to_owned();
    assert!(login.2[0].contains("Max-Age=3600"));
    let session_response = app
        .clone()
        .oneshot(
            Request::builder()
                .uri("/api/auth/get-session")
                .header("cookie", &cookie)
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    let session: Value =
        serde_json::from_slice(&to_bytes(session_response.into_body(), 65536).await.unwrap())
            .unwrap();
    assert_eq!(session["user"]["emailVerified"], true);
    assert_eq!(session["user"]["email"], email);
    let transient = post(
        &app,
        "sign-in/email",
        json!({"email":email,"password":password,"rememberMe":false}),
        None,
    )
    .await;
    assert!(!transient.2[0].contains("Max-Age"));
    assert!(
        transient
            .2
            .iter()
            .any(|cookie| cookie.starts_with("avlu.dont_remember="))
    );
    {
        let c = state.db.lock().await;
        let duration = db::first(
            &c,
            "SELECT expiresAt-createdAt AS duration FROM auth_sessions WHERE token=?",
            vec![transient.1["token"].clone()],
        )
        .await
        .unwrap()
        .unwrap();
        assert_eq!(duration["duration"], 86400000);
    }
    assert_eq!(
        post(
            &app,
            "request-password-reset",
            json!({"email":email,"redirectTo":"http://127.0.0.1:5174/parola-sifirla"}),
            None
        )
        .await
        .0,
        200
    );
    let response = open(&app, &mail_url(&state, email).await).await;
    let destination = url::Url::parse(response.headers()["location"].to_str().unwrap()).unwrap();
    let token = destination
        .query_pairs()
        .find(|(key, _)| key == "token")
        .unwrap()
        .1
        .into_owned();
    let rejected = post(
        &app,
        "reset-password",
        json!({"token":token,"newPassword":"short"}),
        None,
    )
    .await;
    assert_eq!(rejected.0, 400);
    assert_eq!(rejected.1["code"], "PASSWORD_TOO_SHORT");
    let reset = json!({"token":token,"newPassword":"NewCafe8"});
    assert_eq!(
        post(&app, "reset-password", reset.clone(), None).await.0,
        200
    );
    assert_eq!(post(&app, "reset-password", reset, None).await.0, 400);
    {
        let c = state.db.lock().await;
        assert!(
            db::rows(&c, "SELECT id FROM auth_sessions", vec![])
                .await
                .unwrap()
                .is_empty()
        );
    }
    assert_eq!(
        post(
            &app,
            "sign-in/email",
            json!({"email":email,"password":password}),
            None
        )
        .await
        .0,
        401
    );
    let login = post(
        &app,
        "sign-in/email",
        json!({"email":email,"password":"NewCafe8"}),
        None,
    )
    .await;
    assert_eq!(login.0, 200);
    let cookie = login.2[0].split(';').next().unwrap();
    assert_eq!(post(&app, "sign-out", json!({}), Some(cookie)).await.0, 200);
    let forged = post(
        &app,
        "sign-in/email",
        json!({"email":email,"password":"NewCafe8","callbackURL":"https://evil.example"}),
        None,
    )
    .await;
    assert_eq!(forged.0, 403);
}

#[tokio::test]
async fn usernames_are_unique_and_require_email_verification() {
    let (state, app) = setup().await;
    for username in [
        "",
        "ab",
        "has space",
        "a@b",
        "türkçe",
        "abcdefghijklmnopqrstuvwxyz12345",
    ] {
        let result = post(&app, "sign-up/email", json!({"name":"Test","username":username,"email":format!("invalid{}@example.test", username.len()),"password":"Cafe26"}), None).await;
        assert_eq!(result.1["code"], "INVALID_USERNAME");
    }
    let signup = post(&app, "sign-up/email", json!({"name":"Test","username":" Cafe.Owner_1 ","email":"username@example.test","password":"Cafe26"}), None).await;
    assert_eq!(signup.0, 200);
    // A second migration run preserves the username and existing user.
    state.db.migrate().await.unwrap();
    let duplicate = post(&app, "sign-up/email", json!({"name":"Other","username":"CAFE.OWNER_1","email":"other@example.test","password":"Cafe26"}), None).await;
    assert_eq!(duplicate.1["code"], "USERNAME_TAKEN");
    let credentials = json!({"username":"CAFE.OWNER_1","password":"Cafe26"});
    let unverified = post(&app, "sign-in/username", credentials.clone(), None).await;
    assert_eq!(unverified.1["code"], "EMAIL_NOT_VERIFIED");
    open(&app, &mail_url(&state, "username@example.test").await).await;
    let login = post(&app, "sign-in/username", credentials, None).await;
    assert_eq!(login.0, 200);
    assert_eq!(login.1["user"]["id"], signup.1["user"]["id"]);
    assert!(!login.2.is_empty());
    for username in ["missing", "cafe.owner_1"] {
        let rejected = post(
            &app,
            "sign-in/username",
            json!({"username":username,"password":"wrong"}),
            None,
        )
        .await;
        assert_eq!(rejected.0, 401);
        assert_eq!(rejected.1["code"], "INVALID_EMAIL_OR_PASSWORD");
    }
    // Accounts created before usernames remain usable by email.
    {
        let c = state.db.lock().await;
        c.execute("UPDATE auth_users SET username=NULL", ())
            .await
            .unwrap();
    }
    assert_eq!(
        post(
            &app,
            "sign-in/email",
            json!({"email":"username@example.test","password":"Cafe26"}),
            None
        )
        .await
        .0,
        200
    );
}

#[tokio::test]
async fn legacy_users_can_claim_a_username_only_for_their_own_verified_account() {
    let (state, app) = setup().await;
    assert_eq!(
        post(&app, "set-username", json!({"username":"legacy"}), None)
            .await
            .0,
        401
    );
    let signup = post(&app, "sign-up/email", json!({"name":"Legacy","username":"initial","email":"legacy@example.test","password":"Cafe26"}), None).await;
    assert_eq!(signup.0, 200);
    {
        let c = state.db.lock().await;
        c.execute("UPDATE auth_users SET username=NULL", ())
            .await
            .unwrap();
    }
    open(&app, &mail_url(&state, "legacy@example.test").await).await;
    let login = post(
        &app,
        "sign-in/email",
        json!({"email":"legacy@example.test","password":"Cafe26"}),
        None,
    )
    .await;
    assert_eq!(login.0, 200);
    assert!(login.1["user"]["username"].is_null());
    let cookie = login.2[0].split(';').next().unwrap();
    assert_eq!(
        post(
            &app,
            "set-username",
            json!({"username":"bad name"}),
            Some(cookie)
        )
        .await
        .1["code"],
        "INVALID_USERNAME"
    );
    let other = post(
        &app,
        "sign-up/email",
        json!({"name":"Other","username":"taken","email":"taken@example.test","password":"Cafe26"}),
        None,
    )
    .await;
    assert_eq!(other.0, 200);
    assert_eq!(
        post(
            &app,
            "set-username",
            json!({"username":"TAKEN"}),
            Some(cookie)
        )
        .await
        .1["code"],
        "USERNAME_TAKEN"
    );
    let claim = post(
        &app,
        "set-username",
        json!({"username":" Legacy ","userId":other.1["user"]["id"]}),
        Some(cookie),
    )
    .await;
    assert_eq!(claim.0, 200);
    assert_eq!(claim.1["username"], "legacy");
    assert_eq!(
        post(
            &app,
            "set-username",
            json!({"username":"LEGACY"}),
            Some(cookie)
        )
        .await
        .0,
        200
    );
    assert_eq!(
        post(
            &app,
            "set-username",
            json!({"username":"different"}),
            Some(cookie)
        )
        .await
        .1["code"],
        "USERNAME_ALREADY_SET"
    );
    let username_login = post(
        &app,
        "sign-in/username",
        json!({"username":"legacy","password":"Cafe26"}),
        None,
    )
    .await;
    assert_eq!(username_login.0, 200);
    assert_eq!(username_login.1["user"]["id"], signup.1["user"]["id"]);
    {
        let c = state.db.lock().await;
        c.execute(
            "UPDATE auth_users SET emailVerified=0 WHERE email='legacy@example.test'",
            (),
        )
        .await
        .unwrap();
    }
    assert_eq!(
        post(
            &app,
            "set-username",
            json!({"username":"legacy"}),
            Some(cookie)
        )
        .await
        .0,
        401
    );
}
