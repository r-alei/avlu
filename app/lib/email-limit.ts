import { createHash } from "node:crypto";
import type { Database } from "./runtime.ts";

// Per-address limit for verification and password-reset emails: protects the sender mailbox
// (Spacemail: ~500/hour) and recipients from resend spam. Rolling windows, checked atomically.
export const EMAIL_RESEND_SECONDS = 60;
export const EMAIL_HOURLY_MAX = 5;
const HOUR = 3_600_000;

export type EmailLimitResult = { allowed: true } | { allowed: false; retryAfter: number };

export function emailHash(email: string, salt = ""): string {
  return createHash("sha256").update(`${salt}:email:${email.trim().toLowerCase()}`).digest("hex");
}

export async function consumeEmailSend(database: Database, hash: string, now = Date.now()): Promise<EmailLimitResult> {
  const cooldown = EMAIL_RESEND_SECONDS * 1000;
  // One statement = one atomic check-and-insert, also across serverless instances.
  const inserted = await database
    .prepare(
      "INSERT INTO auth_email_sends (email_hash,sent_at) SELECT ?,? WHERE NOT EXISTS (SELECT 1 FROM auth_email_sends WHERE email_hash=? AND sent_at>?) AND (SELECT COUNT(*) FROM auth_email_sends WHERE email_hash=? AND sent_at>?)<?",
    )
    .bind(hash, now, hash, now - cooldown, hash, now - HOUR, EMAIL_HOURLY_MAX)
    .run();
  if (inserted.meta.changes === 1) {
    await database.prepare("DELETE FROM auth_email_sends WHERE sent_at<?").bind(now - HOUR).run();
    return { allowed: true };
  }
  const rows = (
    await database
      .prepare("SELECT sent_at FROM auth_email_sends WHERE email_hash=? AND sent_at>? ORDER BY sent_at")
      .bind(hash, now - HOUR)
      .all<{ sent_at: number }>()
  ).results.map(r => Number(r.sent_at));
  const latest = rows.at(-1) ?? now;
  const waitCooldown = latest + cooldown - now;
  const waitHourly = rows.length >= EMAIL_HOURLY_MAX ? rows[rows.length - EMAIL_HOURLY_MAX] + HOUR - now : 0;
  return { allowed: false, retryAfter: Math.max(1, Math.ceil(Math.max(waitCooldown, waitHourly) / 1000)) };
}

export function emailLimitResponse(retryAfter: number): Response {
  return Response.json(
    { code: "EMAIL_RATE_LIMITED", message: "Too many emails", retryAfter },
    { status: 429, headers: { "X-Retry-After": String(retryAfter) } },
  );
}
