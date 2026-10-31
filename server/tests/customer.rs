use avlu_server::{
    AppState, Config,
    db::{self, Db},
    hash, now, router,
};
use axum::{
    Router,
    body::{Body, to_bytes},
    http::{Request, StatusCode},
};
use serde_json::{Value, json};
use std::sync::Arc;
use tower::ServiceExt;

async fn setup() -> (AppState, Router) {
    let db = Db::local(":memory:").await.unwrap();
    db.migrate().await.unwrap();
    db.migrate().await.unwrap();
    db.backfill().await.unwrap();
    db.backfill().await.unwrap();
    {
        let connection = db.lock().await;
        connection.execute("INSERT INTO qr_links (code,cafe_id,table_number,created_at) VALUES (?,'avlu-moda',1,?)", libsql::params!["a".repeat(32), now()]).await.unwrap();
    }
    let state = AppState {
        db,
        config: Arc::new(Config {
            origin: "http://127.0.0.1:5174".into(),
            rate_limit_salt: "test-salt".into(),
            uploads_path: "missing-test-uploads".into(),
            trust_proxy: true,
            ..Config::local("http://127.0.0.1:5174".into())
        }),
    };
    (state.clone(), router(state))
}

async fn call(
    app: &Router,
    method: &str,
    uri: &str,
    body: Option<Value>,
    headers: &[(&str, &str)],
) -> (StatusCode, Value) {
    let mut request = Request::builder().method(method).uri(uri);
    if body.is_some() {
        request = request
            .header("content-type", "application/json")
            .header("origin", "http://127.0.0.1:5174");
    }
    for (name, value) in headers {
        request = request.header(*name, *value);
    }
    let response = app
        .clone()
        .oneshot(
            request
                .body(Body::from(body.map(|b| b.to_string()).unwrap_or_default()))
                .unwrap(),
        )
        .await
        .unwrap();
    let status = response.status();
    assert_eq!(response.headers()["cache-control"], "no-store");
    let bytes = to_bytes(response.into_body(), 65536).await.unwrap();
    (status, serde_json::from_slice(&bytes).unwrap())
}

fn submission(token: &str) -> Value {
    json!({"message": "  Müzik yüksek.  ", "category": "Ortam", "token": token, "qrCode": "a".repeat(32), "shareTable": false})
}

#[tokio::test]
async fn customer_submission_retry_tracking_and_conflict() {
    let (state, app) = setup().await;
    assert_eq!(
        call(&app, "GET", "/api/context?qr=invalid", None, &[])
            .await
            .0,
        404
    );
    let context = call(
        &app,
        "GET",
        &format!("/api/context?qr={}", "a".repeat(32)),
        None,
        &[],
    )
    .await;
    assert_eq!(context.0, 200);
    assert_eq!(context.1["tableNumber"], 1);
    let token = "b".repeat(64);
    let input = submission(&token);
    assert_eq!(
        call(&app, "POST", "/api/feedback", Some(input.clone()), &[])
            .await
            .0,
        201
    );
    assert_eq!(
        call(&app, "POST", "/api/feedback", Some(input.clone()), &[])
            .await
            .0,
        200
    );
    let mut changed = input.clone();
    changed["message"] = json!("Farklı mesaj");
    assert_eq!(
        call(&app, "POST", "/api/feedback", Some(changed), &[])
            .await
            .0,
        409
    );
    let tracked = call(
        &app,
        "GET",
        "/api/feedback",
        None,
        &[("x-feedback-token", &token)],
    )
    .await;
    assert_eq!(tracked.0, 200);
    assert_eq!(tracked.1["item"]["message"], "Müzik yüksek.");
    assert!(tracked.1["item"]["tableNumber"].is_null());
    assert!(tracked.1["item"].get("tokenHash").is_none());
    let mut shared = submission(&"c".repeat(64));
    shared["shareTable"] = json!(true);
    assert_eq!(
        call(&app, "POST", "/api/feedback", Some(shared), &[])
            .await
            .0,
        201
    );
    let tracked = call(
        &app,
        "GET",
        "/api/feedback",
        None,
        &[("x-feedback-token", &"c".repeat(64))],
    )
    .await;
    assert_eq!(tracked.1["item"]["tableNumber"], 1);
    let connection = state.db.lock().await;
    let stored = db::first(
        &connection,
        "SELECT token_hash FROM feedback WHERE token_hash=?",
        vec![json!(hash(&token))],
    )
    .await
    .unwrap()
    .unwrap();
    assert_eq!(stored["token_hash"], hash(&token));
}

#[tokio::test]
async fn request_validation_limits_and_race() {
    let (_, app) = setup().await;
    let token = "d".repeat(64);
    let input = submission(&token);
    assert_eq!(
        call(
            &app,
            "POST",
            "/api/feedback",
            Some(input.clone()),
            &[("sec-fetch-site", "cross-site")]
        )
        .await
        .0,
        403
    );
    let oversized = json!({"message": "x".repeat(9000)});
    assert_eq!(
        call(&app, "POST", "/api/feedback", Some(oversized), &[])
            .await
            .0,
        413
    );
    let request = Request::builder()
        .method("POST")
        .uri("/api/feedback")
        .body(Body::from("{}"))
        .unwrap();
    assert_eq!(app.clone().oneshot(request).await.unwrap().status(), 415);
    let mut alternate = input.clone();
    alternate["message"] = json!("Başka mesaj");
    let (a, b) = tokio::join!(
        call(&app, "POST", "/api/feedback", Some(input), &[]),
        call(&app, "POST", "/api/feedback", Some(alternate), &[])
    );
    let mut statuses = [a.0.as_u16(), b.0.as_u16()];
    statuses.sort();
    assert_eq!(statuses, [201, 409]);
    for i in 0..10 {
        let body = submission(&format!("{i:064x}"));
        assert_eq!(
            call(
                &app,
                "POST",
                "/api/feedback",
                Some(body),
                &[("x-real-ip", "192.0.2.7")]
            )
            .await
            .0,
            201
        );
    }
    assert_eq!(
        call(
            &app,
            "POST",
            "/api/feedback",
            Some(submission(&"e".repeat(64))),
            &[("x-real-ip", "192.0.2.7")]
        )
        .await
        .0,
        429
    );
}

#[tokio::test]
async fn migrations_transactions_changes_and_logo_blob() {
    let (state, app) = setup().await;
    let backup = tempfile::tempdir().unwrap();
    avlu_server::backup::run(&state.db, backup.path())
        .await
        .unwrap();
    avlu_server::backup::run(&state.db, backup.path())
        .await
        .unwrap();
    assert_eq!(std::fs::read_dir(backup.path()).unwrap().count(), 1);
    {
        let connection = state.db.lock().await;
        let tx = connection.transaction().await.unwrap();
        tx.execute("INSERT INTO rate_limits VALUES ('rollback',1,1)", ())
            .await
            .unwrap();
        assert!(
            tx.execute("INSERT INTO rate_limits VALUES ('rollback',1,1)", ())
                .await
                .is_err()
        );
        tx.rollback().await.unwrap();
        assert!(
            db::first(
                &connection,
                "SELECT key FROM rate_limits WHERE key='rollback'",
                vec![]
            )
            .await
            .unwrap()
            .is_none()
        );
        let tx = connection.transaction().await.unwrap();
        assert_eq!(
            tx.execute("INSERT OR IGNORE INTO rate_limits VALUES ('one',1,1)", ())
                .await
                .unwrap(),
            1
        );
        tx.execute(
            "INSERT INTO rate_limits SELECT 'two',1,1 WHERE changes()=1",
            (),
        )
        .await
        .unwrap();
        assert_eq!(
            tx.execute("INSERT OR IGNORE INTO rate_limits VALUES ('one',1,1)", ())
                .await
                .unwrap(),
            0
        );
        tx.execute(
            "INSERT INTO rate_limits SELECT 'three',1,1 WHERE changes()=1",
            (),
        )
        .await
        .unwrap();
        tx.commit().await.unwrap();
        let rows = db::rows(
            &connection,
            "SELECT key FROM rate_limits ORDER BY key",
            vec![],
        )
        .await
        .unwrap();
        assert_eq!(rows, vec![json!({"key":"one"}), json!({"key":"two"})]);
        connection
            .execute(
                "INSERT INTO files VALUES ('logo','image/png','\"etag\"',?,?)",
                libsql::params![vec![137u8, 80, 78, 71, 0, 255], now()],
            )
            .await
            .unwrap();
        connection.execute("UPDATE branding SET logo_key='logo',logo_type='image/png' WHERE organization_id='org-avlu'", ()).await.unwrap();
    }
    let response = app
        .oneshot(
            Request::builder()
                .uri("/api/logo/org-avlu")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(response.status(), 200);
    assert_eq!(response.headers()["etag"], "\"etag\"");
    assert_eq!(response.headers()["cache-control"], "public, max-age=60");
    assert_eq!(
        to_bytes(response.into_body(), 1024).await.unwrap().to_vec(),
        vec![137, 80, 78, 71, 0, 255]
    );
}

#[tokio::test]
async fn sky_default_update_preserves_custom_branding_and_runs_once() {
    let db = Db::local(":memory:").await.unwrap();
    db.migrate().await.unwrap();
    db.backfill().await.unwrap();
    {
        let c = db.lock().await;
        c.execute("UPDATE branding SET primary_color='#a52d51',background_color='#3f1d31' WHERE organization_id='org-avlu'", ()).await.unwrap();
        c.execute(
            "INSERT INTO organizations VALUES ('custom','Custom','custom',1)",
            (),
        )
        .await
        .unwrap();
        c.execute("INSERT INTO branding (organization_id,primary_color,background_color,updated_at) VALUES ('custom','#244c70','#ffffff',1)", ()).await.unwrap();
    }
    db.update_default_theme().await.unwrap();
    db.update_default_theme().await.unwrap();
    let c = db.lock().await;
    let pilot = db::first(
        &c,
        "SELECT primary_color,background_color FROM branding WHERE organization_id='org-avlu'",
        vec![],
    )
    .await
    .unwrap()
    .unwrap();
    assert_eq!(pilot["primary_color"], "#162620");
    assert_eq!(pilot["background_color"], "#c5e3ef");
    let custom = db::first(
        &c,
        "SELECT primary_color,background_color FROM branding WHERE organization_id='custom'",
        vec![],
    )
    .await
    .unwrap()
    .unwrap();
    assert_eq!(custom["primary_color"], "#244c70");
    assert_eq!(custom["background_color"], "#ffffff");
}
