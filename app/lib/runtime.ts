import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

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

interface InternalStatement extends Statement {
  _execAll<T>(): QueryResult<T>;
}

function createStatement(sqlite: DatabaseSync, sql: string, params: SqlParam[] = []): InternalStatement {
  function execAll<T>(): QueryResult<T> {
    const rows = (sqlite.prepare(sql).all(...params) as Array<Record<string, unknown>>).map(r => ({ ...r })) as T[];
    const m = sqlite
      .prepare("SELECT changes() AS changes, last_insert_rowid() AS last_row_id")
      .get() as { changes: number | bigint; last_row_id: number | bigint };
    return { results: rows, success: true, meta: { changes: Number(m.changes), last_row_id: Number(m.last_row_id) } };
  }

  return {
    _execAll: execAll,
    bind(...values: unknown[]) {
      return createStatement(sqlite, sql, values.map(normalizeParam));
    },
    async all<T>() {
      return execAll<T>();
    },
    async run() {
      return { ...execAll<never>(), results: [] };
    },
    async first<T>(column?: string): Promise<T | null> {
      const row = execAll<Record<string, unknown>>().results[0];
      if (!row) return null;
      return (column ? row[column] : row) as T;
    },
    async raw<T>(): Promise<T[]> {
      return execAll<Record<string, unknown>>().results.map(r => Object.values(r)) as T[];
    },
  };
}

function ensureSchema(sqlite: DatabaseSync): void {
  const existing = new Set(
    (sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>).map(
      r => r.name,
    ),
  );
  if (existing.has("feedback") && existing.has("auth_users")) return;
  const migrations: Array<[string, string]> = [
    ["feedback", "drizzle/0000_happy_butterfly.sql"],
    ["organizations", "drizzle/0001_windy_wallop.sql"],
    ["auth_users", "drizzle/0002_omniscient_blue_marvel.sql"],
  ];
  for (const [table, file] of migrations) {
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
        const results = statements.map(stmt => (stmt as InternalStatement)._execAll<T>());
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

// Runtime data lives outside the build; tracing it would copy the database into the server bundle.
function createFileStore(): FileStore {
  const rootDir = path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.AVLU_UPLOADS_PATH || DEFAULT_UPLOADS_PATH);

  function resolveKey(key: string): { filePath: string; metaPath: string } {
    const filePath = path.resolve(/*turbopackIgnore: true*/ rootDir, key);
    if (!filePath.startsWith(rootDir + path.sep)) {
      throw new Error("Invalid file key");
    }
    return { filePath, metaPath: `${filePath}.meta.json` };
  }

  const etagOf = (bytes: Uint8Array) => `"${createHash("sha256").update(bytes).digest("hex").slice(0, 32)}"`;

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

const globalState = globalThis as unknown as {
  __avluRuntimeCache?: { dbPath: string; db: Database; files: FileStore };
};

function getOrCreateRuntime(): { db: Database; files: FileStore } {
  const dbPath = sqliteDatabasePath();
  const cached = globalState.__avluRuntimeCache;
  if (cached && cached.dbPath === dbPath) return cached;
  const resolved = dbPath === ":memory:" ? ":memory:" : path.resolve(/*turbopackIgnore: true*/ process.cwd(), dbPath);
  if (resolved !== ":memory:") mkdirSync(path.dirname(resolved), { recursive: true });
  const sqlite = new DatabaseSync(resolved);
  sqlite.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  ensureSchema(sqlite);
  const runtime = { dbPath, db: createDatabase(sqlite), files: createFileStore() };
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

export function runtimeEnv(): AvluRuntimeEnv {
  loadEnvOnce();
  const { db, files } = getOrCreateRuntime();
  return {
    DB: db,
    FILES: files,
    ADMIN_EMAIL: process.env.ADMIN_EMAIL,
    RATE_LIMIT_SALT: process.env.RATE_LIMIT_SALT,
    AUTH_SECRET: process.env.AUTH_SECRET,
    AUTH_ORIGIN: process.env.AUTH_ORIGIN,
    SMTP_HOST: process.env.SMTP_HOST,
    SMTP_PORT: process.env.SMTP_PORT,
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASS: process.env.SMTP_PASS,
    MAIL_FROM: process.env.MAIL_FROM,
  };
}
