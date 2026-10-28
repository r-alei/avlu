// Applies missing drizzle/*.sql migrations to the Turso database before `next build`.
// Without TURSO_DATABASE_URL (local development) it does nothing: the local SQLite file
// is migrated automatically on first use by app/lib/runtime.ts.
import { readFileSync } from "node:fs";
import path from "node:path";
import { createTursoDatabase, migrateDatabase, tursoConfig } from "../app/lib/runtime.ts";

const config = tursoConfig();
if (!config) {
  if (process.env.VERCEL) {
    console.error("[db:migrate] TURSO_DATABASE_URL tanımlı değil. Vercel → Settings → Environment Variables içinde Production için ekleyip yeniden deploy et.");
    process.exit(1);
  }
  console.log("[db:migrate] TURSO_DATABASE_URL yok; yerel SQLite kullanılıyor, atlandı.");
  process.exit(0);
}
const host = config.url.startsWith("file:") ? config.url : new URL(config.url.replace(/^libsql:/, "https:")).host;
const applied = await migrateDatabase(createTursoDatabase(config), file => readFileSync(path.resolve(process.cwd(), file), "utf8"));
console.log(applied.length ? `[db:migrate] ${host}: ${applied.join(", ")} uygulandı.` : `[db:migrate] ${host}: şema güncel.`);
