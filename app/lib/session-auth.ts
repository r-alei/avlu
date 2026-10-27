import { betterAuth } from "better-auth";
import type { AuthenticatedUser } from "./auth-user.ts";
import { AppError } from "./domain.ts";
import { applicationUser, type ProviderSession } from "./session-user.ts";

export type SessionRuntimeEnv = {
  DB?: D1Database;
  AUTH_SECRET?: string;
  AUTH_ORIGIN?: string;
};

export type VerificationEmailPayload = {
  user: { id: string; email: string; name: string };
  url: string;
};

export type SessionAuthConfig = {
  database: D1Database;
  secret: string;
  baseURL: string;
  cookiePrefix?: string;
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
): { database: D1Database; secret: string; baseURL: string } {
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
  sendVerificationEmail,
  sendResetPassword,
}: SessionAuthConfig): SessionAuthInstance {
  if (secret.trim().length < 32) throw new AppError("Oturum yapılandırması eksik.", 503);
  const origin = new URL(baseURL).origin;
  return betterAuth({
    database,
    baseURL: origin,
    secret,
    trustedOrigins: [origin],
    user: { modelName: "auth_users" },
    session: { modelName: "auth_sessions", expiresIn: 3600, updateAge: 3600, cookieCache: { enabled: false } },
    account: { modelName: "auth_accounts", accountLinking: { enabled: false } },
    verification: { modelName: "auth_verifications" },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 12,
      autoSignIn: false,
      revokeSessionsOnPasswordReset: true,
      async sendResetPassword({ user, url }: VerificationEmailPayload) {
        if (!sendResetPassword) throw new AppError("Parola sıfırlama gönderimi henüz yapılandırılmadı.", 503);
        await sendResetPassword({ user, url });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: false,
      async sendVerificationEmail({ user, url }: VerificationEmailPayload) {
        if (!sendVerificationEmail) throw new AppError("E-posta doğrulama gönderimi henüz yapılandırılmadı.", 503);
        await sendVerificationEmail({ user, url });
      },
    },
    advanced: {
      cookiePrefix,
      useSecureCookies: origin.startsWith("https://"),
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
    },
    logger: { disabled: true },
    telemetry: { enabled: false },
  });
}

let cachedAuth: { key: string; instance: SessionAuthInstance } | undefined;

function getRuntimeSessionAuth(runtimeEnv: SessionRuntimeEnv, requestOrigin?: string): SessionAuthInstance {
  const config = resolveSessionAuthConfig(runtimeEnv, requestOrigin);
  const key = `${config.baseURL}:${config.secret}`;
  if (!cachedAuth || cachedAuth.key !== key) {
    cachedAuth = { key, instance: createSessionAuth(config) };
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
