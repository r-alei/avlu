// Runs once when the Next.js server starts. Daily database copies are enabled only where
// AVLU_BACKUP_DIR is set (production on Render points it at the persistent disk).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.AVLU_BACKUP_DIR) return;
  const [{ startDailyBackups }, { runtimeEnv }] = await Promise.all([import("./app/lib/backup"), import("./app/lib/runtime")]);
  startDailyBackups(() => runtimeEnv().DB, process.env.AVLU_BACKUP_DIR);
}
