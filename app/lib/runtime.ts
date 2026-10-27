import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const DEFAULT_DB_PATH =
  ".wrangler/state/v3/d1/miniflare-D1DatabaseObject/faaf2b0445ab934c3aac48ddf0cdfade8f9bac050be98993748742cdd2cb05fb.sqlite";

let devVarsLoaded = false;

function loadDevVarsOnce(): void {
  if (devVarsLoaded) return;
  devVarsLoaded = true;
  const devVarsPath = path.resolve(process.cwd(), ".dev.vars");
  if (!existsSync(devVarsPath)) return;
  const content = readFileSync(devVarsPath, "utf8");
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
  loadDevVarsOnce();
  return process.env.AVLU_DB_PATH || DEFAULT_DB_PATH;
}

type SqlParam = null | number | bigint | string | Uint8Array;

function normalizeParam(p: unknown): SqlParam {
  if (p === undefined || p === null) return null;
  if (typeof p === "boolean") return p ? 1 : 0;
  if (p instanceof Date) return p.getTime();
  return p as SqlParam;
}

interface InternalStatement extends D1PreparedStatement {
  _execAll<T = Record<string, unknown>>(): D1Result<T>;
}

function createStatement(sqlite: DatabaseSync, sql: string, params: SqlParam[] = []): InternalStatement {
  function execAll<T = Record<string, unknown>>(): D1Result<T> {
    const s = sqlite.prepare(sql);
    const rawRows = s.all(...params) as Array<Record<string, unknown>>;
    const rows = rawRows.map(r => ({ ...r })) as T[];
    const m = sqlite
      .prepare("SELECT changes() AS changes, last_insert_rowid() AS last_row_id")
      .get() as { changes: number | bigint; last_row_id: number | bigint };
    const changes = Number(m.changes);
    const lastRowId = Number(m.last_row_id);
    return {
      results: rows,
      success: true,
      meta: {
        changes,
        last_row_id: lastRowId,
        duration: 0,
        size_after: 0,
        rows_read: rows.length,
        rows_written: changes,
        changed_db: changes > 0,
      },
    };
  }

  const stmt: InternalStatement = {
    _execAll: execAll,
    bind(...values: unknown[]) {
      return createStatement(sqlite, sql, values.map(normalizeParam));
    },
    async all<T = Record<string, unknown>>() {
      return execAll<T>();
    },
    async run<T = Record<string, unknown>>() {
      const { meta } = execAll<T>();
      return {
        results: [] as T[],
        success: true,
        meta,
      };
    },
    async first<T = unknown>(colName?: string): Promise<T | null> {
      const { results } = execAll<Record<string, unknown>>();
      const row = results[0];
      if (!row) return null;
      return (colName ? row[colName] : row) as T;
    },
    async raw<T = unknown[]>(): Promise<T[]> {
      const { results } = execAll<Record<string, unknown>>();
      return results.map(r => Object.values(r)) as T[];
    },
  } as unknown as InternalStatement;

  return stmt;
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
    const sqlPath = path.resolve(process.cwd(), file);
    if (!existsSync(sqlPath)) continue;
    const sql = readFileSync(sqlPath, "utf8");
    for (const statement of sql.split(";").filter(s => s.trim())) {
      sqlite.exec(statement);
    }
  }
}

export function createD1Database(sqlite: DatabaseSync): D1Database {
  return {
    prepare(sql: string): D1PreparedStatement {
      return createStatement(sqlite, sql);
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
      sqlite.exec("BEGIN IMMEDIATE");
      try {
        const results: D1Result<T>[] = [];
        for (const stmt of statements) {
          const internal = stmt as Partial<InternalStatement>;
          if (typeof internal._execAll === "function") {
            results.push(internal._execAll<T>());
          } else {
            results.push(await stmt.all<T>());
          }
        }
        sqlite.exec("COMMIT");
        return results;
      } catch (error) {
        try {
          sqlite.exec("ROLLBACK");
        } catch {}
        throw error;
      }
    },
    async exec(sql: string): Promise<D1ExecResult> {
      sqlite.exec(sql);
      return { count: 1, duration: 0 };
    },
    async dump(): Promise<ArrayBuffer> {
      return new ArrayBuffer(0);
    },
    withSession(): D1DatabaseSession {
      throw new Error("D1DatabaseSession not implemented");
    },
  } as D1Database;
}

async function toBytes(value: unknown): Promise<Uint8Array> {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  if (typeof value === "string") return new TextEncoder().encode(value);
  if (value && typeof (value as ReadableStream<Uint8Array>).getReader === "function") {
    const reader = (value as ReadableStream<Uint8Array>).getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value: chunk } = await reader.read();
      if (done) break;
      chunks.push(chunk);
      total += chunk.byteLength;
    }
    const out = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      out.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return out;
  }
  return new Uint8Array(0);
}

function createLocalR2Bucket(): R2Bucket {
  const rootDir = path.resolve(process.cwd(), ".wrangler/state/r2-local");

  function resolveKey(key: string): { filePath: string; metaPath: string } {
    const filePath = path.resolve(rootDir, key);
    if (!filePath.startsWith(rootDir + path.sep)) {
      throw new Error("Invalid R2 key");
    }
    return { filePath, metaPath: `${filePath}.meta.json` };
  }

  return {
    async put(key: string, value: unknown, options?: R2PutOptions): Promise<R2Object> {
      const { filePath, metaPath } = resolveKey(key);
      mkdirSync(path.dirname(filePath), { recursive: true });
      const bytes = await toBytes(value);
      const etag = `"${createHash("sha256").update(bytes).digest("hex").slice(0, 32)}"`;
      const httpMeta = options?.httpMetadata as { contentType?: string } | undefined;
      const contentType = httpMeta?.contentType || "application/octet-stream";
      writeFileSync(filePath, bytes);
      writeFileSync(metaPath, JSON.stringify({ contentType, etag }));
      return { key, etag, httpEtag: etag, size: bytes.byteLength } as unknown as R2Object;
    },
    async get(key: string): Promise<R2ObjectBody | null> {
      const { filePath, metaPath } = resolveKey(key);
      if (!existsSync(filePath)) return null;
      const buf = readFileSync(filePath);
      const bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
      let meta = {
        contentType: "application/octet-stream",
        etag: `"${createHash("sha256").update(bytes).digest("hex").slice(0, 32)}"`,
      };
      if (existsSync(metaPath)) {
        try {
          meta = { ...meta, ...JSON.parse(readFileSync(metaPath, "utf8")) };
        } catch {}
      }
      return {
        body: bytes as unknown as ReadableStream,
        httpEtag: meta.etag,
        etag: meta.etag,
        size: bytes.byteLength,
        httpMetadata: { contentType: meta.contentType },
      } as unknown as R2ObjectBody;
    },
    async delete(keys: string | string[]): Promise<void> {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const key of list) {
        const { filePath, metaPath } = resolveKey(key);
        rmSync(filePath, { force: true });
        rmSync(metaPath, { force: true });
      }
    },
  } as unknown as R2Bucket;
}

const globalState = globalThis as unknown as {
  __avluRuntimeCache?: {
    dbPath: string;
    sqlite: DatabaseSync;
    db: D1Database;
    bucket: R2Bucket;
  };
};

function getOrCreateRuntime(): { db: D1Database; bucket: R2Bucket } {
  const dbPath = sqliteDatabasePath();
  const cached = globalState.__avluRuntimeCache;
  if (cached && cached.dbPath === dbPath) {
    return { db: cached.db, bucket: cached.bucket };
  }
  if (dbPath !== ":memory:") {
    mkdirSync(path.dirname(path.resolve(process.cwd(), dbPath)), { recursive: true });
  }
  const sqlite = new DatabaseSync(dbPath === ":memory:" ? ":memory:" : path.resolve(process.cwd(), dbPath));
  sqlite.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  ensureSchema(sqlite);
  const db = createD1Database(sqlite);
  const bucket = createLocalR2Bucket();
  globalState.__avluRuntimeCache = { dbPath, sqlite, db, bucket };
  return { db, bucket };
}

export type AvluRuntimeEnv = {
  DB: D1Database;
  BUCKET: R2Bucket;
  ADMIN_EMAIL?: string;
  RATE_LIMIT_SALT?: string;
  AUTH_SECRET?: string;
  AUTH_ORIGIN?: string;
};

export function runtimeEnv(): AvluRuntimeEnv {
  loadDevVarsOnce();
  const { db, bucket } = getOrCreateRuntime();
  return {
    DB: db,
    BUCKET: bucket,
    ADMIN_EMAIL: process.env.ADMIN_EMAIL,
    RATE_LIMIT_SALT: process.env.RATE_LIMIT_SALT,
    AUTH_SECRET: process.env.AUTH_SECRET,
    AUTH_ORIGIN: process.env.AUTH_ORIGIN,
  };
}
