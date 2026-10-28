// Sends one verification-style test email with the SMTP_* values from .env.local.
// Usage: npm run mail:test -- you@example.com
import { createSmtpSender, smtpConfigFromEnv, verificationMail } from "../app/lib/mailer.ts";

const to = process.argv[2];
if (!to) {
  console.error("Kullanım: npm run mail:test -- alici@ornek.com");
  process.exit(1);
}
const config = smtpConfigFromEnv(process.env);
if (!config) {
  console.error("SMTP_HOST, SMTP_USER ve SMTP_PASS .env.local içinde tanımlı olmalı.");
  process.exit(1);
}
console.log(`Gönderiliyor: ${config.host}:${config.port} (${config.secure ? "SSL" : "STARTTLS"}) ${config.user} -> ${to}`);
try {
  await createSmtpSender(config)(verificationMail(to, "https://example.com/test-baglantisi"));
  console.log("Gönderildi. Gelen kutusunu (ve spam klasörünü) kontrol et.");
} catch (error) {
  console.error("Gönderilemedi:", error instanceof Error ? error.message : error);
  process.exit(1);
}
