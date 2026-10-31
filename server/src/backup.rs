use crate::{AppError, AppResult, db::Db};
use std::path::Path;

pub async fn run(db: &Db, directory: &Path) -> AppResult<()> {
    std::fs::create_dir_all(directory).map_err(AppError::internal)?;
    let date = chrono::Utc::now().format("%Y-%m-%d").to_string();
    let output = directory.join(format!("avlu-{date}.sqlite"));
    if output.exists() {
        return Ok(());
    }
    let temporary = directory.join(format!("avlu-{date}.sqlite.tmp"));
    if temporary.exists() {
        std::fs::remove_file(&temporary).map_err(AppError::internal)?;
    }
    {
        let c = db.lock().await;
        c.execute("VACUUM INTO ?", [temporary.to_string_lossy().to_string()])
            .await?;
    }
    std::fs::rename(&temporary, &output).map_err(AppError::internal)?;
    let mut copies: Vec<_> = std::fs::read_dir(directory)
        .map_err(AppError::internal)?
        .filter_map(Result::ok)
        .map(|entry| entry.path())
        .filter(|path| {
            path.file_name()
                .and_then(|v| v.to_str())
                .is_some_and(|name| {
                    name.len() == 22
                        && name.starts_with("avlu-")
                        && name.ends_with(".sqlite")
                        && chrono::NaiveDate::parse_from_str(&name[5..15], "%Y-%m-%d").is_ok()
                })
        })
        .collect();
    copies.sort();
    let expired = copies.len().saturating_sub(14);
    for file in copies.into_iter().take(expired) {
        std::fs::remove_file(file).map_err(AppError::internal)?;
    }
    Ok(())
}
