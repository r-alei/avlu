import nodemailer from "nodemailer";

// Outgoing email over SMTP. Provider-agnostic: Spacemail, Gmail, Resend or Brevo
// only differ by the SMTP_* environment values.

export type SmtpEnv = {
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  MAIL_FROM?: string;
};

export type SmtpConfig = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
};

export type MailMessage = { to: string; subject: string; text: string; html: string };

export function smtpConfigFromEnv(env: SmtpEnv): SmtpConfig | undefined {
  const host = env.SMTP_HOST?.trim();
  const user = env.SMTP_USER?.trim();
  const pass = env.SMTP_PASS ?? "";
  if (!host || !user || !pass) return undefined;
  const port = Number(env.SMTP_PORT?.trim() || "465");
  if (!Number.isInteger(port) || port <= 0 || port > 65535) return undefined;
  const from = env.MAIL_FROM?.trim() || `Avlu <${user}>`;
  // 465 = implicit TLS (SSL); 587 = STARTTLS upgrade.
  return { host, port, secure: port === 465, user, pass, from };
}

export function createSmtpSender(config: SmtpConfig): (message: MailMessage) => Promise<void> {
  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    requireTLS: !config.secure,
    auth: { user: config.user, pass: config.pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  return async (message) => {
    await transport.sendMail({ from: config.from, ...message });
  };
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function actionMail(to: string, subject: string, intro: string, button: string, url: string, outro: string): MailMessage {
  const text = `${intro}\n\n${url}\n\n${outro}`;
  const safeUrl = escapeHtml(url);
  const html = `<!doctype html><html lang="tr"><body style="margin:0;padding:24px;background:#f6efe6;font-family:Arial,sans-serif;color:#2b1a1f">
<div style="max-width:480px;margin:0 auto;background:#fffaf3;border-radius:12px;padding:28px">
<p style="margin:0 0 20px;font-size:16px;line-height:1.5">${escapeHtml(intro)}</p>
<p style="margin:0 0 24px"><a href="${safeUrl}" style="display:inline-block;background:#7a1f35;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">${escapeHtml(button)}</a></p>
<p style="margin:0;font-size:13px;line-height:1.5;color:#6b5a5e">${escapeHtml(outro)}</p>
</div></body></html>`;
  return { to, subject, text, html };
}

export function verificationMail(to: string, url: string): MailMessage {
  return actionMail(
    to,
    "Avlu - E-posta adresini doğrula",
    "Avlu hesabını etkinleştirmek için e-posta adresini doğrula.",
    "E-postamı doğrula",
    url,
    "Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin.",
  );
}

export type NewFeedbackMail = {
  organization: string;
  branch: string;
  category: string;
  message: string;
  tableNumber: number | null;
  url: string;
};

export function newFeedbackMail(to: string, item: NewFeedbackMail): MailMessage {
  const where = item.tableNumber ? `Masa ${item.tableNumber}` : "Masa paylaşılmadı";
  const place = `${item.organization} · ${item.branch}`;
  const text = `${place}\nYeni bildirim (${item.category}, ${where}):\n\n${item.message}\n\nYanıtlamak için: ${item.url}`;
  const html = `<!doctype html><html lang="tr"><body style="margin:0;padding:24px;background:#f6efe6;font-family:Arial,sans-serif;color:#2b1a1f">
<div style="max-width:480px;margin:0 auto;background:#fffaf3;border-radius:12px;padding:28px">
<p style="margin:0 0 4px;font-size:13px;color:#6b5a5e">${escapeHtml(place)}</p>
<p style="margin:0 0 16px;font-size:18px;font-weight:bold">Yeni bildirim · ${escapeHtml(item.category)} · ${escapeHtml(where)}</p>
<p style="margin:0 0 24px;padding:14px 16px;background:#f6efe6;border-radius:8px;font-size:15px;line-height:1.5;white-space:pre-wrap">${escapeHtml(item.message)}</p>
<p style="margin:0"><a href="${escapeHtml(item.url)}" style="display:inline-block;background:#7a1f35;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Bildirimi aç</a></p>
</div></body></html>`;
  return { to, subject: `Yeni bildirim · ${item.branch} · ${item.category}`, text, html };
}

export function resetPasswordMail(to: string, url: string): MailMessage {
  return actionMail(
    to,
    "Avlu - Parola sıfırlama",
    "Avlu parolanı sıfırlamak için aşağıdaki bağlantıyı kullan.",
    "Yeni parola belirle",
    url,
    "Bu isteği sen yapmadıysan parolan değişmez; bu e-postayı yok sayabilirsin.",
  );
}
