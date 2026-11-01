use libsql::{Builder, Connection, Database, TransactionBehavior};
use serde_json::{Map, Value, json};
use std::{path::Path, sync::Arc};
use tokio::sync::{Mutex, MutexGuard};

use crate::{AppError, AppResult, now};

const MIGRATIONS: &[(&str, &str)] = &[
    (
        "feedback",
        include_str!("../../drizzle/0000_happy_butterfly.sql"),
    ),
    (
        "organizations",
        include_str!("../../drizzle/0001_windy_wallop.sql"),
    ),
    (
        "auth_users",
        include_str!("../../drizzle/0002_omniscient_blue_marvel.sql"),
    ),
    ("files", include_str!("../../drizzle/0003_stored_files.sql")),
    (
        "auth_email_sends",
        include_str!("../../drizzle/0004_auth_limits.sql"),
    ),
    (
        "organization_plans",
        include_str!("../../drizzle/0005_organization_plans.sql"),
    ),
    (
        "auth_usernames",
        include_str!("../../drizzle/0006_auth_usernames.sql"),
    ),
    (
        "auth_username_fields",
        include_str!("../../drizzle/0007_shared_username.sql"),
    ),
];

#[derive(Clone)]
pub struct Db {
    // Keep the database alive for both local and remote connections. A single
    // connection serializes transactions in this small, single-process app.
    _database: Arc<Database>,
    connection: Arc<Mutex<Connection>>,
}

impl Db {
    pub async fn local(path: &str) -> AppResult<Self> {
        if path != ":memory:"
            && let Some(parent) = Path::new(path).parent()
            && !parent.as_os_str().is_empty()
        {
            std::fs::create_dir_all(parent).map_err(AppError::internal)?;
        }
        Self::from_database(Builder::new_local(path).build().await?).await
    }

    pub async fn remote(url: String, token: String) -> AppResult<Self> {
        Self::from_database(Builder::new_remote(url, token).build().await?).await
    }

    async fn from_database(database: Database) -> AppResult<Self> {
        let connection = database.connect()?;
        connection
            .execute_batch("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;")
            .await?;
        Ok(Self {
            _database: Arc::new(database),
            connection: Arc::new(Mutex::new(connection)),
        })
    }

    pub async fn lock(&self) -> MutexGuard<'_, Connection> {
        self.connection.lock().await
    }

    pub async fn migrate(&self) -> AppResult<()> {
        let connection = self.lock().await;
        for (marker, sql) in MIGRATIONS {
            if first(
                &connection,
                "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
                vec![json!(marker)],
            )
            .await?
            .is_none()
            {
                let tx = connection
                    .transaction_with_behavior(TransactionBehavior::Immediate)
                    .await?;
                tx.execute_batch(sql).await?;
                tx.commit().await?;
            }
        }
        Ok(())
    }

    pub async fn backfill(&self) -> AppResult<()> {
        let connection = self.lock().await;
        if first(
            &connection,
            "SELECT id FROM data_migrations WHERE id='legacy-avlu-v1'",
            vec![],
        )
        .await?
        .is_some()
        {
            return Ok(());
        }
        let tx = connection
            .transaction_with_behavior(TransactionBehavior::Immediate)
            .await?;
        let timestamp = now();
        tx.execute("INSERT OR IGNORE INTO organizations (id,name,slug,created_at) VALUES ('org-avlu','Avlu','avlu',?)", [timestamp]).await?;
        tx.execute("INSERT OR IGNORE INTO branches (id,organization_id,name,slug,table_count,created_at) SELECT 'avlu-moda','org-avlu','Moda şubesi','moda',MAX(12,COALESCE((SELECT MAX(table_number) FROM qr_links WHERE cafe_id='avlu-moda'),0)),?", [timestamp]).await?;
        tx.execute("INSERT OR IGNORE INTO branding (organization_id,primary_color,background_color,updated_at) VALUES ('org-avlu','#162620','#c5e3ef',?)", [timestamp]).await?;
        // The original pilot business keeps every feature, like other businesses that predate plans.
        tx.execute("INSERT OR IGNORE INTO organization_plans (organization_id,plan,plan_until,updated_at) VALUES ('org-avlu','premium',NULL,?)", [timestamp]).await?;
        tx.execute("INSERT OR IGNORE INTO memberships (user_id,organization_id,scope,role,email,created_at) SELECT user_id,'org-avlu','*','owner','',created_at FROM admin_members WHERE cafe_id='avlu-moda'", ()).await?;
        tx.execute(
            "INSERT OR IGNORE INTO data_migrations (id,completed_at) VALUES ('legacy-avlu-v1',?)",
            [timestamp],
        )
        .await?;
        tx.commit().await?;
        Ok(())
    }

    pub async fn update_default_theme(&self) -> AppResult<()> {
        let connection = self.lock().await;
        let tx = connection
            .transaction_with_behavior(TransactionBehavior::Immediate)
            .await?;
        if first(
            &tx,
            "SELECT id FROM data_migrations WHERE id='sky-default-theme-v1'",
            vec![],
        )
        .await?
        .is_none()
        {
            let timestamp = now();
            // Only the exact old default pair changes; custom branding survives.
            tx.execute("UPDATE branding SET primary_color='#162620',background_color='#c5e3ef',updated_at=? WHERE lower(primary_color)='#a52d51' AND lower(background_color)='#3f1d31'",[timestamp]).await?;
            tx.execute(
                "INSERT INTO data_migrations (id,completed_at) VALUES ('sky-default-theme-v1',?)",
                [timestamp],
            )
            .await?;
        }
        tx.commit().await?;
        Ok(())
    }
}

pub fn params(values: Vec<Value>) -> Vec<libsql::Value> {
    values
        .into_iter()
        .map(|value| match value {
            Value::Null => libsql::Value::Null,
            Value::Bool(value) => libsql::Value::Integer(i64::from(value)),
            Value::Number(value) => match value.as_i64() {
                Some(value) => libsql::Value::Integer(value),
                None => libsql::Value::Real(value.as_f64().unwrap_or(0.0)),
            },
            Value::String(value) => libsql::Value::Text(value),
            other => libsql::Value::Text(other.to_string()),
        })
        .collect()
}

pub async fn rows(connection: &Connection, sql: &str, values: Vec<Value>) -> AppResult<Vec<Value>> {
    let mut result = connection.query(sql, params(values)).await?;
    let mut output = Vec::new();
    while let Some(row) = result.next().await? {
        let mut object = Map::new();
        for index in 0..row.column_count() {
            let name = row.column_name(index).unwrap_or("").to_owned();
            let value = match row.get_value(index)? {
                libsql::Value::Null => Value::Null,
                libsql::Value::Integer(value) => json!(value),
                libsql::Value::Real(value) => json!(value),
                libsql::Value::Text(value) => json!(value),
                libsql::Value::Blob(value) => json!(value),
            };
            object.insert(name, value);
        }
        output.push(Value::Object(object));
    }
    Ok(output)
}

pub async fn first(
    connection: &Connection,
    sql: &str,
    values: Vec<Value>,
) -> AppResult<Option<Value>> {
    Ok(rows(connection, sql, values).await?.into_iter().next())
}
