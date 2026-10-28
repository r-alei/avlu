import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { createClient } from "@libsql/client";
import { createLibsqlDatabase, migrateDatabase } from "../app/lib/runtime.ts";
import { consumeEmailSend, emailHash } from "../app/lib/email-limit.ts";
import { createSessionAuth } from "../app/lib/session-auth.ts";
import { clientIp } from "../app/lib/client-ip.ts";

async function database() {
  const db = createLibsqlDatabase(createClient({ url: ":memory:" }));
  await migrateDatabase(db, file => readFileSync(file, "utf8"));
  return db;
}

test("per-address limit: one email per 60 s, at most 5 per rolling hour", async () => {
  const db = await database();
  const hash = emailHash(" Owner@Example.com ", "salt");
  assert.equal(hash, emailHash("owner@example.com", "salt"), "address is normalized");
  const t0 = 1_000_000_000_000;
  assert.deepEqual(await consumeEmailSend(db, hash, t0), { allowed: true });
  assert.deepEqual(await consumeEmailSend(db, hash, t0 + 15_000), { allowed: false, retryAfter: 45 });
  assert.deepEqual(await consumeEmailSend(db, emailHash("other@example.com", "salt"), t0 + 15_000), { allowed: true }, "other addresses are independent");
  for (let i = 1; i < 5; i++) assert.deepEqual(await consumeEmailSend(db, hash, t0 + i * 61_000), { allowed: true });
  const blocked = await consumeEmailSend(db, hash, t0 + 5 * 61_000);
  assert.equal(blocked.allowed, false, "sixth email within the hour is refused");
  assert.equal(blocked.retryAfter, Math.ceil((t0 + 3_600_000 - (t0 + 5 * 61_000)) / 1000), "waits until the oldest send leaves the hour");
  assert.deepEqual(await consumeEmailSend(db, hash, t0 + 3_600_001), { allowed: true }, "allowed again after the hour");
});

test("auth handler returns 429 with retryAfter for a second verification email on a public origin", async () => {
  const db = await database();
  const origin = "https://avlu.example.test";
  let sent = 0;
  const auth = createSessionAuth({
    database: db, baseURL: origin, secret: randomBytes(32).toString("hex"), rateLimitSalt: "s",
    async sendVerificationEmail() { sent++; },
    async sendResetPassword() { sent++; },
  });
  const post = (route, body, ip) => auth.handler(new Request(`${origin}/api/auth/${route}`, {
    method: "POST", headers: { Origin: origin, "Content-Type": "application/json", "x-forwarded-for": ip }, body: JSON.stringify(body),
  }));
  const email = "new@example.test";
  assert.equal((await post("sign-up/email", { name: "Yeni", email, password: randomBytes(18).toString("hex") }, "203.0.113.1")).status, 200);
  assert.equal(sent, 1);
  const again = await post("send-verification-email", { email }, "203.0.113.2");
  assert.equal(again.status, 429, "different IP, same address: still limited");
  const payload = await again.json();
  assert.equal(payload.code, "EMAIL_RATE_LIMITED");
  assert.ok(payload.retryAfter > 0 && payload.retryAfter <= 60);
  assert.equal(sent, 1, "no second email was sent");
  assert.equal((await post("request-password-reset", { email: "someone@example.test", redirectTo: `${origin}/parola-sifirla` }, "203.0.113.3")).status, 200, "other addresses are not affected");
});

test("clientIp prefers the hosting proxy headers", () => {
  assert.equal(clientIp(new Headers({ "x-real-ip": "198.51.100.7", "x-forwarded-for": "10.0.0.1" })), "198.51.100.7");
  assert.equal(clientIp(new Headers({ "x-forwarded-for": "198.51.100.8, 10.0.0.1" })), "198.51.100.8");
  assert.equal(clientIp(new Headers({ "cf-connecting-ip": "198.51.100.9" })), "198.51.100.9");
  assert.equal(clientIp(new Headers()), "unavailable");
});
