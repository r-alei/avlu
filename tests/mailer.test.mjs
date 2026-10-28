import test from "node:test";
import assert from "node:assert/strict";
import { resetPasswordMail, smtpConfigFromEnv, verificationMail } from "../app/lib/mailer.ts";

test("SMTP config is absent until host, user and password exist", () => {
  assert.equal(smtpConfigFromEnv({}), undefined);
  assert.equal(smtpConfigFromEnv({ SMTP_HOST: "mail.example.com", SMTP_USER: "a@example.com" }), undefined);
  assert.equal(smtpConfigFromEnv({ SMTP_HOST: "mail.example.com", SMTP_USER: "a@example.com", SMTP_PASS: "x", SMTP_PORT: "abc" }), undefined);
});

test("SMTP port selects SSL or STARTTLS and sender defaults to user", () => {
  const ssl = smtpConfigFromEnv({ SMTP_HOST: " mail.example.com ", SMTP_USER: "a@example.com", SMTP_PASS: "x" });
  assert.deepEqual(ssl, { host: "mail.example.com", port: 465, secure: true, user: "a@example.com", pass: "x", from: "Avlu <a@example.com>" });
  const starttls = smtpConfigFromEnv({ SMTP_HOST: "h", SMTP_PORT: "587", SMTP_USER: "u", SMTP_PASS: "p", MAIL_FROM: "Destek <d@example.com>" });
  assert.equal(starttls?.secure, false);
  assert.equal(starttls?.from, "Destek <d@example.com>");
});

test("mail templates carry the link and escape HTML", () => {
  const url = "https://avlu.example.com/api/auth/verify-email?token=a&b=<x>";
  const verify = verificationMail("u@example.com", url);
  assert.equal(verify.to, "u@example.com");
  assert.ok(verify.text.includes(url));
  assert.ok(verify.html.includes("token=a&amp;b=&lt;x&gt;"));
  assert.ok(!verify.html.includes("<x>"));
  assert.ok(resetPasswordMail("u@example.com", url).subject.includes("Parola"));
});
