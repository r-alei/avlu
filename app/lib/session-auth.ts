import { betterAuth } from "better-auth";
import { username } from "better-auth/plugins/username";
import type { AuthenticatedUser } from "./auth-user.ts";
import { AppError } from "./domain.ts";
import { applicationUser, type ProviderSession } from "./session-user.ts";
import type { Database } from "./runtime.ts";
import { consumeEmailSend, emailHash, emailLimitResponse } from "./email-limit.ts";
import { createSmtpSender, resetPasswordMail, smtpConfigFromEnv, verificationMail, type SmtpEnv } from "./mailer.ts";

export type SessionRuntimeEnv = SmtpEnv & {
  DB?: Database;
  RATE_LIMIT_SALT?: string;
  AUTH_SECRET?: string;
  AUTH_ORIGIN?: string;
};

export type VerificationEmailPayload = {
  user: { id: string; email: string; name: string };
  url: string;
};

export type SessionAuthConfig = {
  database: Database;
  secret: string;
  baseURL: string;
  cookiePrefix?: string;
  /** Salt for hashing addresses in the per-address email limit. */
  rateLimitSalt?: string;
  /** Defaults to on for public origins and off on local loopback (tests resend immediately). */
  limitEmails?: boolean;
  sendVerificationEmail?: (payload: VerificationEmailPayload) => Promise<void>;
  sendResetPassword?: (payload: VerificationEmailPayload) => Promise<void>;
};

export interface SessionAuthInstance {
  api: {
    getSession(input: { headers: Headers }): Promise<ProviderSession>;
  };
  handler(request: Request): Promise<Response>;
  options: Record<string, unknown>;
}

export function resolveSessionAuthConfig(
  runtimeEnv: SessionRuntimeEnv,
  requestOrigin?: string,
): { database: Database; secret: string; baseURL: string } {
  if (!runtimeEnv.DB) throw new AppError("Veritabanına şu anda ulaşılamıyor. Lütfen tekrar deneyin.", 503);
  const secret = runtimeEnv.AUTH_SECRET?.trim() ?? "";
  if (secret.length < 32) throw new AppError("Oturum yapılandırması eksik.", 503);
  const configuredOrigin = runtimeEnv.AUTH_ORIGIN?.trim();
  let baseURL: string;
  try {
    const parsed = new URL(configuredOrigin || requestOrigin || "");
    if (configuredOrigin && parsed.origin !== configuredOrigin) throw new Error();
    if (!configuredOrigin && !["127.0.0.1", "localhost"].includes(parsed.hostname)) throw new Error();
    baseURL = parsed.origin;
  } catch {
    throw new AppError("Oturum adresi yapılandırması geçersiz.", 503);
  }
  return { database: runtimeEnv.DB, secret, baseURL };
}

export function createSessionAuth({
  database,
  secret,
  baseURL,
  cookiePrefix = "avlu",
  rateLimitSalt = "",
  limitEmails,
  sendVerificationEmail,
  sendResetPassword,
}: SessionAuthConfig): SessionAuthInstance {
  if (secret.trim().length < 32) throw new AppError("Oturum yapılandırması eksik.", 503);
  const parsedOrigin = new URL(baseURL);
  const origin = parsedOrigin.origin;
  const isLoopback = ["127.0.0.1", "localhost"].includes(parsedOrigin.hostname);
  const instance = betterAuth({
    database,
    plugins: [username({ displayUsername: false, immutableUsername: true, usernameNormalization: value => value.trim().toLowerCase(), validationOrder: { username: "post-normalization" } })],
    baseURL: origin,
    secret,
    trustedOrigins: [origin],
    rateLimit: {
      enabled: !isLoopback,
      // Stored in the database: in-memory counters do not survive across serverless instances.
      storage: "database",
      modelName: "auth_rate_limits",
      // Per-IP ceilings for email-sending routes; the per-address limit is applied in handler().
      customRules: {
        "/sign-up/email": { window: 3600, max: 10 },
        "/send-verification-email": { window: 3600, max: 10 },
        "/request-password-reset": { window: 3600, max: 10 },
      },
    },
    user: { modelName: "auth_users" },
    session: { modelName: "auth_sessions", expiresIn: 3600, updateAge: 3600, cookieCache: { enabled: false } },
    account: { modelName: "auth_accounts", accountLinking: { enabled: false } },
    verification: { modelName: "auth_verifications" },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 6,
      autoSignIn: false,
      revokeSessionsOnPasswordReset: true,
      ...(sendResetPassword
        ? {
            async sendResetPassword({ user, url }: VerificationEmailPayload) {
              await sendResetPassword({ user, url });
            },
          }
        : {}),
    },
    emailVerification: {
      sendOnSignUp: Boolean(sendVerificationEmail),
      autoSignInAfterVerification: false,
      ...(sendVerificationEmail
        ? {
            async sendVerificationEmail({ user, url }: VerificationEmailPayload) {
              await sendVerificationEmail({ user, url });
            },
          }
        : {}),
    },
    advanced: {
      cookiePrefix,
      useSecureCookies: origin.startsWith("https://"),
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
    },
    logger: { disabled: true },
    telemetry: { enabled: false },
  });
  return {
    api: instance.api,
    options: instance.options,
    async handler(request: Request): Promise<Response> {
      const pathname = new URL(request.url).pathname;
      if (!sendResetPassword && pathname.endsWith("/request-password-reset")) {
        return Response.json({ code: "EMAIL_PROVIDER_UNCONFIGURED", error: "Parola sıfırlama gönderimi henüz yapılandırılmadı." }, { status: 503 });
      }
      if (!sendVerificationEmail && (pathname.endsWith("/sign-up/email") || pathname.endsWith("/send-verification-email"))) {
        return Response.json({ code: "EMAIL_PROVIDER_UNCONFIGURED", error: "E-posta doğrulama gönderimi henüz yapılandırılmadı." }, { status: 503 });
      }
      if ((limitEmails ?? !isLoopback) && request.method === "POST" && EMAIL_ROUTES.some(route => pathname.endsWith(route))) {
        const body: unknown = await request.clone().json().catch(() => null);
        const email = body && typeof body === "object" && "email" in body && typeof body.email === "string" ? body.email : "";
        if (email.trim()) {
          const result = await consumeEmailSend(database, emailHash(email, rateLimitSalt));
          if (!result.allowed) return emailLimitResponse(result.retryAfter);
        }
      }
      if (request.method === "POST" && pathname.endsWith("/set-username")) {
        const session = await instance.api.getSession({ headers: request.headers });
        if (!session?.user.emailVerified) return Response.json({ code: "UNAUTHORIZED" }, { status: 401 });
        const body: unknown = await request.json().catch(() => null);
        const value = body && typeof body === "object" && "username" in body && typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
        if (!/^[a-z0-9_.]{3,30}$/.test(value)) return Response.json({ code: "INVALID_USERNAME" }, { status: 400 });
        const url = new URL(request.url);
        url.pathname = url.pathname.replace(/\/set-username$/, "/update-user");
        return instance.handler(new Request(url, { method: "POST", headers: request.headers, body: JSON.stringify({ username: value }) }));
      }
      return instance.handler(request);
    },
  };
}

// Routes that send an email to the address in the request body.
const EMAIL_ROUTES = ["/sign-up/email", "/send-verification-email", "/request-password-reset"];

let cachedAuth: { key: string; instance: SessionAuthInstance } | undefined;

function getRuntimeSessionAuth(runtimeEnv: SessionRuntimeEnv, requestOrigin?: string): SessionAuthInstance {
  const config = resolveSessionAuthConfig(runtimeEnv, requestOrigin);
  const isLocalLoopback = !runtimeEnv.AUTH_ORIGIN?.trim() && ["127.0.0.1", "localhost"].includes(new URL(config.baseURL).hostname);
  const localMailSink = isLocalLoopback
    ? async ({ user, url }: VerificationEmailPayload) => {
        await config.database.prepare("CREATE TABLE IF NOT EXISTS local_mail (email TEXT PRIMARY KEY NOT NULL,url TEXT NOT NULL,created_at INTEGER NOT NULL)").run();
        await config.database
          .prepare("INSERT INTO local_mail (email,url,created_at) VALUES (?,?,?) ON CONFLICT(email) DO UPDATE SET url=excluded.url,created_at=excluded.created_at")
          .bind(user.email, url, Date.now())
          .run();
      }
    : undefined;
  // Local loopback always uses the local mail box (tests read it); real SMTP is used
  // only on a configured public origin. Without SMTP there, email routes fail closed (503).
  const smtp = isLocalLoopback ? undefined : smtpConfigFromEnv(runtimeEnv);
  const mailKey = smtp ? [smtp.host, smtp.port, smtp.user, smtp.pass, smtp.from].join(":") : "nomail";
  const key = `${config.baseURL}:${config.secret}:${isLocalLoopback ? "local" : "prod"}:${mailKey}`;
  if (!cachedAuth || cachedAuth.key !== key) {
    const send = smtp ? createSmtpSender(smtp) : undefined;
    cachedAuth = {
      key,
      instance: createSessionAuth({
        ...config,
        rateLimitSalt: runtimeEnv.RATE_LIMIT_SALT ?? "",
        sendVerificationEmail: send ? ({ user, url }) => send(verificationMail(user.email, url)) : localMailSink,
        sendResetPassword: send ? ({ user, url }) => send(resetPasswordMail(user.email, url)) : localMailSink,
      }),
    };
  }
  return cachedAuth.instance;
}

export async function getSessionUser(requestHeaders: Headers, runtimeEnv: SessionRuntimeEnv): Promise<AuthenticatedUser | null> {
  if (!runtimeEnv.DB || !runtimeEnv.AUTH_SECRET || runtimeEnv.AUTH_SECRET.trim().length < 32) return null;
  const host = requestHeaders.get("x-forwarded-host") || requestHeaders.get("host");
  const proto = requestHeaders.get("x-forwarded-proto") || (host?.startsWith("127.0.0.1") || host?.startsWith("localhost") ? "http" : "https");
  const requestOrigin = host ? `${proto}://${host}` : undefined;
  let auth: SessionAuthInstance;
  try {
    auth = getRuntimeSessionAuth(runtimeEnv, requestOrigin);
  } catch {
    return null;
  }
  const session = await auth.api.getSession({ headers: requestHeaders });
  return applicationUser(session);
}

export async function handleSessionAuthRequest(request: Request, runtimeEnv: SessionRuntimeEnv): Promise<Response> {
  const auth = getRuntimeSessionAuth(runtimeEnv, new URL(request.url).origin);
  return auth.handler(request);
}
