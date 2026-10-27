import { createSessionAuth, type SessionAuthInstance } from "../../app/lib/session-auth.ts";

export const AUTH_ORIGIN = "http://127.0.0.1:5175";
export const SPIKE_MARKER = "avlu-session-auth-002";

export function createSpikeAuth(database: D1Database, secret: string): SessionAuthInstance {
  return createSessionAuth({
    database,
    baseURL: AUTH_ORIGIN,
    secret,
    cookiePrefix: "avlu-spike-002",
    async sendVerificationEmail({ user, url }) {
      // Private local test sink, not an email delivery service or HTTP inbox.
      await database.prepare("INSERT INTO spike_mail (email,url,created_at) VALUES (?,?,?) ON CONFLICT(email) DO UPDATE SET url=excluded.url,created_at=excluded.created_at")
        .bind(user.email, url, Date.now()).run();
    },
    async sendResetPassword({ user, url }) {
      await database.prepare("INSERT INTO spike_mail (email,url,created_at) VALUES (?,?,?) ON CONFLICT(email) DO UPDATE SET url=excluded.url,created_at=excluded.created_at")
        .bind(user.email, url, Date.now()).run();
    },
  });
}

let cached: SessionAuthInstance | undefined;
export function spikeAuth(database: D1Database): SessionAuthInstance {
  // Ephemeral LOCAL key, generated inside a request. A Worker restart invalidates
  // cookies and verification links. Production needs a managed stable secret.
  return cached ??= createSpikeAuth(database, crypto.randomUUID() + crypto.randomUUID());
}
