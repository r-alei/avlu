import type { Database } from "./runtime.ts";
import { createSmtpSender, newFeedbackMail, smtpConfigFromEnv, type MailMessage, type SmtpEnv } from "./mailer.ts";

export type NewFeedback = {
  organizationId: string;
  organization: string;
  branchId: string;
  branch: string;
  category: string;
  message: string;
  tableNumber: number | null;
};

// Everyone who can see the branch inbox: organization-wide owners ('*') and branch-scoped members.
export async function branchRecipients(database: Database, organizationId: string, branchId: string): Promise<string[]> {
  const rows = (
    await database
      .prepare(
        "SELECT DISTINCT lower(COALESCE(NULLIF(u.email,''),m.email)) AS email FROM memberships m LEFT JOIN auth_users u ON u.id=m.user_id WHERE m.organization_id=? AND (m.scope='*' OR m.scope=?)",
      )
      .bind(organizationId, branchId)
      .all<{ email: string | null }>()
  ).results;
  return rows.map(r => r.email ?? "").filter(email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
}

// Sends one email per recipient so addresses are not exposed to each other.
// A failed recipient does not stop the others; returns how many were sent.
export async function notifyNewFeedback(
  database: Database,
  origin: string,
  item: NewFeedback,
  send: (message: MailMessage) => Promise<void>,
): Promise<number> {
  const recipients = await branchRecipients(database, item.organizationId, item.branchId);
  const url = `${origin}/isletme?sube=${encodeURIComponent(item.branchId)}`;
  const results = await Promise.allSettled(
    recipients.map(to =>
      send(newFeedbackMail(to, { organization: item.organization, branch: item.branch, category: item.category, message: item.message, tableNumber: item.tableNumber, url })),
    ),
  );
  for (const result of results) if (result.status === "rejected") console.error("[notify] email failed", result.reason);
  return results.filter(result => result.status === "fulfilled").length;
}

// Real alerts only run on a configured public origin with SMTP (production).
export function feedbackNotifier(env: SmtpEnv & { AUTH_ORIGIN?: string }): ((database: Database, item: NewFeedback) => Promise<number>) | undefined {
  const origin = env.AUTH_ORIGIN?.trim();
  const smtp = smtpConfigFromEnv(env);
  if (!origin || !smtp) return undefined;
  const send = createSmtpSender(smtp);
  return (database, item) => notifyNewFeedback(database, origin, item, send);
}
