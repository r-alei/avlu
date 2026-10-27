import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createDatabase } from "../app/lib/runtime.ts";
import { backupDatabase } from "../app/lib/backup.ts";

test("backupDatabase writes one readable copy per day and keeps only the newest copies", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "avlu-backup-"));
  const sqlite = new DatabaseSync(":memory:");
  try {
    sqlite.exec("CREATE TABLE feedback (id TEXT); INSERT INTO feedback VALUES ('a'),('b');");
    const database = createDatabase(sqlite);
    for (const day of ["2026-10-01", "2026-10-02", "2026-10-03"]) writeFileSync(path.join(dir, `avlu-${day}.sqlite`), "");
    writeFileSync(path.join(dir, "notes.txt"), "keep");

    const file = await backupDatabase(database, dir, new Date("2026-10-04T12:00:00Z"), 2);
    assert.equal(path.basename(file), "avlu-2026-10-04.sqlite");
    const copy = new DatabaseSync(file);
    assert.equal(copy.prepare("SELECT count(*) AS n FROM feedback").get().n, 2);
    copy.close();
    assert.deepEqual(readdirSync(dir).sort(), ["avlu-2026-10-03.sqlite", "avlu-2026-10-04.sqlite", "notes.txt"]);

    sqlite.exec("INSERT INTO feedback VALUES ('c')");
    assert.equal(await backupDatabase(database, dir, new Date("2026-10-04T23:00:00Z"), 2), null, "same day must not overwrite");
  } finally {
    sqlite.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
