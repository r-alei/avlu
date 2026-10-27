import { betterAuth } from "better-auth";

export const AUTH_ORIGIN = "http://127.0.0.1:5175";
export const SPIKE_MARKER = "avlu-session-auth-002";

export function createSpikeAuth(database: D1Database, secret: string) {
  return betterAuth({
    database,
    baseURL: AUTH_ORIGIN,
    secret,
    trustedOrigins: [AUTH_ORIGIN],
    user: { modelName: "auth_users" },
    session: { modelName: "auth_sessions", expiresIn: 3600, updateAge: 3600, cookieCache: { enabled: false } },
    account: { modelName: "auth_accounts", accountLinking: { enabled: false } },
    verification: { modelName: "auth_verifications" },
    emailAndPassword: { enabled: true, requireEmailVerification: true, minPasswordLength: 12, autoSignIn: false },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: false,
      async sendVerificationEmail({ user, url }) {
        // Private local test sink, not an email delivery service or HTTP inbox.
        await database.prepare("INSERT INTO spike_mail (email,url,created_at) VALUES (?,?,?) ON CONFLICT(email) DO UPDATE SET url=excluded.url,created_at=excluded.created_at")
          .bind(user.email, url, Date.now()).run();
      },
    },
    advanced: { cookiePrefix: "avlu-spike-002", useSecureCookies: false, defaultCookieAttributes: { httpOnly: true, sameSite: "lax" } },
    logger: { disabled: true },
    telemetry: { enabled: false },
  });
}

let cached: ReturnType<typeof createSpikeAuth> | undefined;
export function spikeAuth(database: D1Database) {
  // Ephemeral LOCAL key, generated inside a request. A Worker restart invalidates
  // cookies and verification links. Production needs a managed stable secret.
  return cached ??= createSpikeAuth(database, crypto.randomUUID() + crypto.randomUUID());
}
