import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import path from "node:path";
import type { Database } from "./runtime.ts";

const PREFIX = "avlu-";
const SUFFIX = ".sqlite";

// Writes one consistent copy per UTC day with VACUUM INTO (safe while the app keeps writing),
// then keeps only the newest `keep` copies. Returns the new file, or null if today's copy exists.
export async function backupDatabase(database: Database, dir: string, now = new Date(), keep = 14): Promise<string | null> {
  mkdirSync(/*turbopackIgnore: true*/ dir, { recursive: true });
  const file = path.join(/*turbopackIgnore: true*/ dir, `${PREFIX}${now.toISOString().slice(0, 10)}${SUFFIX}`);
  if (existsSync(/*turbopackIgnore: true*/ file)) return null;
  const temporary = `${file}.tmp`;
  rmSync(/*turbopackIgnore: true*/ temporary, { force: true });
  await database.prepare("VACUUM INTO ?").bind(temporary).run();
  renameSync(/*turbopackIgnore: true*/ temporary, file);
  const expired = readdirSync(/*turbopackIgnore: true*/ dir)
    .filter(name => name.startsWith(PREFIX) && name.endsWith(SUFFIX))
    .sort()
    .slice(0, -keep);
  for (const name of expired) rmSync(path.join(/*turbopackIgnore: true*/ dir, name));
  return file;
}

const HOUR = 60 * 60 * 1000;

export function startDailyBackups(database: () => Database, dir: string): void {
  const run = () =>
    backupDatabase(database(), dir).then(
      file => file && console.log(`[backup] ${file}`),
      error => console.error("[backup] failed", error),
    );
  void run();
  setInterval(run, HOUR).unref();
}
