import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createRequire } from "node:module";
import { createClient } from "@libsql/client/web";

const DEFAULT_DB_PATH = "data/avlu.sqlite";
const DEFAULT_UPLOADS_PATH = "data/uploads";

// Better Auth recognises this prepare/batch/exec shape and drives it through its
// SQLite dialect; application code uses the same small surface.
export type SqlParam = null | number | bigint | string | Uint8Array;
export type QueryMeta = { changes: number; last_row_id: number };
export type QueryResult<T = Record<string, unknown>> = { results: T[]; success: true; meta: QueryMeta };
export interface Statement {
  bind(...values: unknown[]): Statement;
  all<T = Record<string, unknown>>(): Promise<QueryResult<T>>;
  run(): Promise<QueryResult<never>>;
  first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
  raw<T = unknown[]>(): Promise<T[]>;
}
export interface Database {
  prepare(sql: string): Statement;
  batch<T = Record<string, unknown>>(statements: Statement[]): Promise<QueryResult<T>[]>;
  exec(sql: string): Promise<void>;
}
export type StoredFile = { body: Uint8Array<ArrayBuffer>; contentType: string; etag: string };
export interface FileStore {
  put(key: string, bytes: Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<StoredFile | null>;
  delete(key: string): Promise<void>;
}

// Ordered schema history. A migration is applied when its marker table is missing.
export const MIGRATIONS: Array<[table: string, file: string]> = [
  ["feedback", "drizzle/0000_happy_butterfly.sql"],
  ["organizations", "drizzle/0001_windy_wallop.sql"],
  ["auth_users", "drizzle/0002_omniscient_blue_marvel.sql"],
  ["files", "drizzle/0003_stored_files.sql"],
  ["auth_email_sends", "drizzle/0004_auth_limits.sql"],
  ["organization_plans", "drizzle/0005_organization_plans.sql"],
  ["auth_usernames", "drizzle/0006_auth_usernames.sql"],
  ["auth_username_fields", "drizzle/0007_shared_username.sql"],
];

let envLoaded = false;

// Next.js loads .env.local itself; plain Node test scripts import this module directly.
function loadEnvOnce(): void {
  if (envLoaded) return;
  envLoaded = true;
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return;
  const content = readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

export function sqliteDatabasePath(): string {
  loadEnvOnce();
  return process.env.AVLU_DB_PATH || DEFAULT_DB_PATH;
}

function normalizeParam(p: unknown): SqlParam {
  if (p === undefined || p === null) return null;
  if (typeof p === "boolean") return p ? 1 : 0;
  if (p instanceof Date) return p.getTime();
  return p as SqlParam;
}

function statementApi(sqlOf: () => string, bind: (values: SqlParam[]) => Statement, execAll: <T>() => Promise<QueryResult<T>>) {
  return {
    bind(...values: unknown[]) {
      return bind(values.map(normalizeParam));
    },
    async all<T>() {
      return execAll<T>();
    },
    async run() {
      return { ...(await execAll<never>()), results: [] };
    },
    async first<T>(column?: string): Promise<T | null> {
      const row = (await execAll<Record<string, unknown>>()).results[0];
      if (!row) return null;
      return (column ? row[column] : row) as T;
    },
    async raw<T>(): Promise<T[]> {
      return (await execAll<Record<string, unknown>>()).results.map(r => Object.values(r)) as T[];
    },
    toString: sqlOf,
  };
}

// ---- Local file database (node:sqlite) ----------------------------------------------

interface NodeStatement extends Statement {
  _execSync<T>(): QueryResult<T>;
}

function createStatement(sqlite: DatabaseSync, sql: string, params: SqlParam[] = []): NodeStatement {
  function execSync<T>(): QueryResult<T> {
    const rows = (sqlite.prepare(sql).all(...params) as Array<Record<string, unknown>>).map(r => ({ ...r })) as T[];
    const m = sqlite
      .prepare("SELECT changes() AS changes, last_insert_rowid() AS last_row_id")
      .get() as { changes: number | bigint; last_row_id: number | bigint };
    return { results: rows, success: true, meta: { changes: Number(m.changes), last_row_id: Number(m.last_row_id) } };
  }
  return {
    _execSync: execSync,
    ...statementApi(() => sql, values => createStatement(sqlite, sql, values), async <T>() => execSync<T>()),
  };
}

function ensureSchema(sqlite: DatabaseSync): void {
  const existing = new Set(
    (sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>).map(
      r => r.name,
    ),
  );
  for (const [table, file] of MIGRATIONS) {
    if (existing.has(table)) continue;
    const sqlPath = path.resolve(/*turbopackIgnore: true*/ process.cwd(), file);
    if (!existsSync(sqlPath)) continue;
    const sql = readFileSync(sqlPath, "utf8");
    for (const statement of sql.split(";").filter(s => s.trim())) {
      sqlite.exec(statement);
    }
  }
}

export function createDatabase(sqlite: DatabaseSync): Database {
  return {
    prepare(sql: string): Statement {
      return createStatement(sqlite, sql);
    },
    async batch<T>(statements: Statement[]): Promise<QueryResult<T>[]> {
      sqlite.exec("BEGIN IMMEDIATE");
      try {
        const results = statements.map(stmt => (stmt as NodeStatement)._execSync<T>());
        sqlite.exec("COMMIT");
        return results;
      } catch (error) {
        try {
          sqlite.exec("ROLLBACK");
        } catch {}
        throw error;
      }
    },
    async exec(sql: string): Promise<void> {
      sqlite.exec(sql);
    },
  };
}

// ---- Remote database (Turso / libSQL) -----------------------------------------------

type LibsqlStatement = { sql: string; args: SqlParam[] };
type LibsqlResult = {
  columns: string[];
  rows: ArrayLike<unknown>[];
  rowsAffected: number;
  lastInsertRowid?: bigint | number | undefined;
};
// Structural subset of @libsql/client's Client, so tests can pass any libSQL client.
export interface LibsqlClient {
  execute(statement: LibsqlStatement): Promise<LibsqlResult>;
  batch(statements: LibsqlStatement[], mode: "write"): Promise<LibsqlResult[]>;
  executeMultiple(sql: string): Promise<void>;
}

function libsqlValue(value: unknown): unknown {
  return value instanceof ArrayBuffer ? new Uint8Array(value) : value;
}

function libsqlResult<T>(result: LibsqlResult): QueryResult<T> {
  const rows = Array.from(result.rows, row =>
    Object.fromEntries(result.columns.map((column, index) => [column, libsqlValue(row[index])])),
  ) as T[];
  return {
    results: rows,
    success: true,
    meta: { changes: result.rowsAffected, last_row_id: Number(result.lastInsertRowid ?? 0) },
  };
}

interface RemoteStatement extends Statement {
  _statement: LibsqlStatement;
}

function createRemoteStatement(client: LibsqlClient, sql: string, args: SqlParam[] = []): RemoteStatement {
  const statement = { sql, args };
  return {
    _statement: statement,
    ...statementApi(
      () => sql,
      values => createRemoteStatement(client, sql, values),
      async <T>() => libsqlResult<T>(await client.execute(statement)),
    ),
  };
}

export function createLibsqlDatabase(client: LibsqlClient): Database {
  return {
    prepare(sql: string): Statement {
      return createRemoteStatement(client, sql);
    },
    async batch<T>(statements: Statement[]): Promise<QueryResult<T>[]> {
      // A "write" batch runs as one transaction on the server.
      const results = await client.batch(statements.map(stmt => (stmt as RemoteStatement)._statement), "write");
      return results.map(result => libsqlResult<T>(result));
    },
    async exec(sql: string): Promise<void> {
      await client.executeMultiple(sql);
    },
  };
}

// Applies missing migrations through the shared Database surface (used for Turso at build time).
export async function migrateDatabase(database: Database, readSql: (file: string) => string): Promise<string[]> {
  const rows = (await database.prepare("SELECT name FROM sqlite_master WHERE type='table'").all<{ name: string }>()).results;
  const existing = new Set(rows.map(r => r.name));
  const applied: string[] = [];
  for (const [table, file] of MIGRATIONS) {
    if (existing.has(table)) continue;
    const statements = readSql(file).split(";").filter(s => s.trim());
    await database.batch(statements.map(sql => database.prepare(sql)));
    applied.push(file);
  }
  return applied;
}

export function tursoConfig(): { url: string; authToken?: string } | undefined {
  loadEnvOnce();
  const url = process.env.TURSO_DATABASE_URL?.trim();
  if (!url) return undefined;
  return { url, authToken: process.env.TURSO_AUTH_TOKEN?.trim() || undefined };
}

export function createTursoDatabase(config: { url: string; authToken?: string }): Database {
  if (config.url.startsWith("file:")) {
    // Local libSQL file: lets the full API test suite run on the same engine as Turso.
    // Loaded lazily so production bundles only carry the HTTP client.
    const local = createRequire(import.meta.url)("@libsql/client") as { createClient: (c: { url: string }) => unknown };
    return createLibsqlDatabase(local.createClient({ url: config.url }) as LibsqlClient);
  }
  return createLibsqlDatabase(createClient({ url: config.url, authToken: config.authToken }) as unknown as LibsqlClient);
}

// ---- Files (logos) --------------------------------------------------------------------

const etagOf = (bytes: Uint8Array) => `"${createHash("sha256").update(bytes).digest("hex").slice(0, 32)}"`;

// Runtime data lives outside the build; tracing it would copy the database into the server bundle.
// Read-only fallback for logos uploaded before files moved into the database.
function createDiskFileStore(): FileStore {
  const rootDir = path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.AVLU_UPLOADS_PATH || DEFAULT_UPLOADS_PATH);

  function resolveKey(key: string): { filePath: string; metaPath: string } {
    const filePath = path.resolve(/*turbopackIgnore: true*/ rootDir, key);
    if (!filePath.startsWith(rootDir + path.sep)) {
      throw new Error("Invalid file key");
    }
    return { filePath, metaPath: `${filePath}.meta.json` };
  }

  return {
    async put(key, bytes, contentType) {
      const { filePath, metaPath } = resolveKey(key);
      mkdirSync(path.dirname(filePath), { recursive: true });
      writeFileSync(filePath, bytes);
      writeFileSync(metaPath, JSON.stringify({ contentType, etag: etagOf(bytes) }));
    },
    async get(key) {
      const { filePath, metaPath } = resolveKey(key);
      if (!existsSync(filePath)) return null;
      const body = new Uint8Array(readFileSync(filePath));
      let meta = { contentType: "application/octet-stream", etag: etagOf(body) };
      if (existsSync(/*turbopackIgnore: true*/ metaPath)) {
        try {
          meta = { ...meta, ...JSON.parse(readFileSync(/*turbopackIgnore: true*/ metaPath, "utf8")) };
        } catch {}
      }
      return { body, ...meta };
    },
    async delete(key) {
      const { filePath, metaPath } = resolveKey(key);
      rmSync(filePath, { force: true });
      rmSync(metaPath, { force: true });
    },
  };
}

// Logos are small (<= 256 KB) and serverless hosts have no persistent disk, so they live in the database.
export function createDatabaseFileStore(database: Database, legacy?: FileStore): FileStore {
  return {
    async put(key, bytes, contentType) {
      await database
        .prepare("INSERT INTO files (key,content_type,etag,body,created_at) VALUES (?,?,?,?,?) ON CONFLICT(key) DO UPDATE SET content_type=excluded.content_type,etag=excluded.etag,body=excluded.body")
        .bind(key, contentType, etagOf(bytes), bytes, Date.now())
        .run();
    },
    async get(key) {
      const row = await database
        .prepare("SELECT content_type,etag,body FROM files WHERE key=?")
        .bind(key)
        .first<{ content_type: string; etag: string; body: Uint8Array }>();
      if (row) return { body: new Uint8Array(row.body), contentType: row.content_type, etag: row.etag };
      return legacy ? legacy.get(key) : null;
    },
    async delete(key) {
      await database.prepare("DELETE FROM files WHERE key=?").bind(key).run();
      if (legacy) await legacy.delete(key);
    },
  };
}

// ---- Runtime --------------------------------------------------------------------------

const globalState = globalThis as unknown as {
  __avluRuntimeCache?: { source: string; db: Database; files: FileStore };
};

function getOrCreateRuntime(): { db: Database; files: FileStore } {
  const turso = tursoConfig();
  const source = turso ? `turso:${turso.url}` : `file:${sqliteDatabasePath()}`;
  const cached = globalState.__avluRuntimeCache;
  if (cached && cached.source === source) return cached;
  let runtime: { source: string; db: Database; files: FileStore };
  if (turso) {
    // Schema is migrated at build time (scripts/db-migrate.mjs); serverless instances only connect.
    const db = createTursoDatabase(turso);
    runtime = { source, db, files: createDatabaseFileStore(db) };
  } else {
    if (process.env.VERCEL) {
      // Serverless file systems are read-only and ephemeral; a local SQLite file would fail or lose data.
      throw new Error("TURSO_DATABASE_URL tanımlı değil: Vercel'de veritabanı olarak Turso gerekir (Settings → Environment Variables, Production).");
    }
    const dbPath = sqliteDatabasePath();
    const resolved = dbPath === ":memory:" ? ":memory:" : path.resolve(/*turbopackIgnore: true*/ process.cwd(), dbPath);
    if (resolved !== ":memory:") mkdirSync(path.dirname(resolved), { recursive: true });
    const sqlite = new DatabaseSync(resolved);
    sqlite.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
    ensureSchema(sqlite);
    const db = createDatabase(sqlite);
    runtime = { source, db, files: createDatabaseFileStore(db, createDiskFileStore()) };
  }
  globalState.__avluRuntimeCache = runtime;
  return runtime;
}

export type AvluRuntimeEnv = {
  DB: Database;
  FILES: FileStore;
  ADMIN_EMAIL?: string;
  RATE_LIMIT_SALT?: string;
  AUTH_SECRET?: string;
  AUTH_ORIGIN?: string;
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  MAIL_FROM?: string;
};

// Public HTTPS origin used for auth cookies, email links and CSRF checks. Explicit AUTH_ORIGIN wins;
// on Vercel it falls back to the project's production domain (set by Vercel, never by the request).
// "avlu.example.com", "https://avlu.example.com/" and "https://avlu.example.com" all normalize alike.
export function publicOrigin(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const vercelDomain = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  const raw = env.AUTH_ORIGIN?.trim() || (vercelDomain ? vercelDomain : "");
  if (!raw) return undefined;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    return new URL(withScheme).origin;
  } catch {
    return raw; // left invalid on purpose: session-auth rejects it with a clear 503
  }
}

export function runtimeEnv(): AvluRuntimeEnv {
  loadEnvOnce();
  const { db, files } = getOrCreateRuntime();
  return {
    DB: db,
    FILES: files,
    ADMIN_EMAIL: process.env.ADMIN_EMAIL,
    RATE_LIMIT_SALT: process.env.RATE_LIMIT_SALT,
    AUTH_SECRET: process.env.AUTH_SECRET,
    AUTH_ORIGIN: publicOrigin(),
    SMTP_HOST: process.env.SMTP_HOST,
    SMTP_PORT: process.env.SMTP_PORT,
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASS: process.env.SMTP_PASS,
    MAIL_FROM: process.env.MAIL_FROM,
  };
}
