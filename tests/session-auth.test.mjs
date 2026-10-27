import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { getMigrations } from "better-auth/db/migration";
import { createD1Database } from "../app/lib/runtime.ts";
import { createSessionAuth, resolveSessionAuthConfig } from "../app/lib/session-auth.ts";
import { applicationUser } from "../app/lib/session-user.ts";
import { preparedRequest, stripSitesIdentityHeaders } from "../app/lib/prepared-request.ts";

test("applicationUser maps only a verified provider identity without changing its ID", () => {
  const user = { id: "new-provider-id", email: "owner@example.test", name: "İşletme Sahibi", emailVerified: true };
  assert.deepEqual(applicationUser({ user }), { userId: user.id, email: user.email, displayName: user.name, fullName: user.name });
  assert.equal(applicationUser({ user: { ...user, emailVerified: false } }), null);
  assert.equal(applicationUser(null), null);
});

test("preparedRequest strips trusted Sites headers and bounds incoming body size", async () => {
  const incoming = new Request("http://127.0.0.1/api/invitations", {
    method: "PATCH",
    headers: { "oai-authenticated-user-id": "forged", "oai-authenticated-user-email": "forged@example.test" },
    body: '{"token":"test"}',
  });
  const stripped = stripSitesIdentityHeaders(new Request("http://127.0.0.1/api/context", { headers: { "oai-authenticated-user-id": "forged" } }));
  assert.equal(stripped.headers.get("oai-authenticated-user-id"), null);
  const clean = await preparedRequest(incoming);
  assert.equal(incoming.bodyUsed, true);
  assert.equal(clean.headers.get("oai-authenticated-user-id"), null);
  assert.equal(await clean.text(), '{"token":"test"}');
  const oversized = new Request("http://127.0.0.1/api/auth/sign-up/email", { method: "POST", body: "123456789" });
  assert.equal(await preparedRequest(oversized, 8), null);
});

test("resolveSessionAuthConfig enforces database, secret length, and origin boundaries", () => {
  const fakeDb = {};
  const secret = "s".repeat(32);
  assert.throws(() => resolveSessionAuthConfig({ AUTH_SECRET: secret }, "http://127.0.0.1:5173"), { status: 503 });
  assert.throws(() => resolveSessionAuthConfig({ DB: fakeDb, AUTH_SECRET: "short" }, "http://127.0.0.1:5173"), { status: 503 });
  assert.throws(() => resolveSessionAuthConfig({ DB: fakeDb, AUTH_SECRET: secret }, "https://unconfigured.example"), { status: 503 });
  assert.deepEqual(
    resolveSessionAuthConfig({ DB: fakeDb, AUTH_SECRET: secret, AUTH_ORIGIN: "https://cafe.example.com" }),
    { database: fakeDb, secret, baseURL: "https://cafe.example.com" },
  );
  assert.deepEqual(
    resolveSessionAuthConfig({ DB: fakeDb, AUTH_SECRET: secret }, "http://127.0.0.1:5173/giris"),
    { database: fakeDb, secret, baseURL: "http://127.0.0.1:5173" },
  );
});

test("0002 auth migration provisions an empty SQLite database for Better Auth without spike_mail", async () => {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys = ON;");
  try {
    const database = createD1Database(sqlite);
    for (const file of ["0000_happy_butterfly.sql", "0001_windy_wallop.sql", "0002_omniscient_blue_marvel.sql"]) {
      const sql = await readFile(path.resolve("drizzle", file), "utf8");
      for (const statement of sql.split(";").filter(value => value.trim())) {
        await database.prepare(statement).run();
      }
    }
    const tables = await database.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
    const names = new Set(tables.results.map(row => row.name));
    for (const required of ["auth_users", "auth_sessions", "auth_accounts", "auth_verifications", "organizations", "branches", "memberships", "invitations", "feedback"]) {
      assert.ok(names.has(required), `Missing migrated table: ${required}`);
    }
    assert.ok(!names.has("spike_mail"), "Production migrations must not create spike_mail");

    const origin = "http://127.0.0.1:5173";
    const secret = randomBytes(32).toString("hex");
    let verificationURL = "";
    let resetURL = "";
    const auth = createSessionAuth({
      database,
      baseURL: origin,
      secret,
      async sendVerificationEmail({ url }) {
        verificationURL = url;
      },
      async sendResetPassword({ url }) {
        resetURL = url;
      },
    });
    const migration = await getMigrations(auth.options);
    assert.equal(migration.toBeCreated.length, 0);
    assert.equal(migration.toBeAdded.length, 0);

    const email = "owner@example.test";
    const password = randomBytes(18).toString("hex");
    const signUp = await auth.handler(new Request(`${origin}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Kafe Sahibi", email, password, callbackURL: `${origin}/giris?verified=1` }),
    }));
    assert.equal(signUp.status, 200);
    assert.ok(verificationURL.startsWith(`${origin}/api/auth/verify-email`));

    const unverifiedSignIn = await auth.handler(new Request(`${origin}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    }));
    assert.equal(unverifiedSignIn.status, 403);

    const verify = await auth.handler(new Request(verificationURL, { method: "GET" }));
    assert.ok([200, 302].includes(verify.status));

    const signIn = await auth.handler(new Request(`${origin}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    }));
    assert.equal(signIn.status, 200);
    const setCookie = signIn.headers.get("set-cookie") || "";
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Lax/i);
    const cookie = setCookie.split(";")[0];

    const session = await auth.api.getSession({ headers: new Headers({ Cookie: cookie }) });
    const mapped = applicationUser(session);
    assert.ok(mapped);
    assert.equal(mapped.email, email);
    assert.equal(mapped.displayName, "Kafe Sahibi");

    const requestReset = await auth.handler(new Request(`${origin}/api/auth/request-password-reset`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ email, redirectTo: `${origin}/parola-sifirla` }),
    }));
    assert.equal(requestReset.status, 200);
    assert.ok(resetURL.startsWith(`${origin}/api/auth/reset-password/`));

    const resetCallback = await auth.handler(new Request(resetURL, { method: "GET" }));
    assert.equal(resetCallback.status, 302);
    const redirected = new URL(resetCallback.headers.get("location") || "", origin);
    assert.equal(redirected.pathname, "/parola-sifirla");
    const resetToken = redirected.searchParams.get("token");
    assert.ok(resetToken);

    const newPassword = randomBytes(18).toString("hex");
    const performReset = await auth.handler(new Request(`${origin}/api/auth/reset-password`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ token: resetToken, newPassword }),
    }));
    assert.equal(performReset.status, 200);
    assert.equal(applicationUser(await auth.api.getSession({ headers: new Headers({ Cookie: cookie }) })), null);

    const oldSignIn = await auth.handler(new Request(`${origin}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    }));
    assert.equal(oldSignIn.status, 401);

    const newSignIn = await auth.handler(new Request(`${origin}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: newPassword }),
    }));
    assert.equal(newSignIn.status, 200);
    const newCookie = (newSignIn.headers.get("set-cookie") || "").split(";")[0];
    assert.equal(applicationUser(await auth.api.getSession({ headers: new Headers({ Cookie: newCookie }) }))?.email, email);

    const signOut = await auth.handler(new Request(`${origin}/api/auth/sign-out`, {
      method: "POST",
      headers: { Origin: origin, Cookie: newCookie, "Content-Type": "application/json" },
      body: "{}",
    }));
    assert.equal(signOut.status, 200);
    assert.equal(applicationUser(await auth.api.getSession({ headers: new Headers({ Cookie: newCookie }) })), null);

    const unconfiguredAuth = createSessionAuth({ database, baseURL: origin, secret });
    await unconfiguredAuth.api.getSession({ headers: new Headers() });
    const blockedReset = await unconfiguredAuth.handler(new Request(`${origin}/api/auth/request-password-reset`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ email, redirectTo: `${origin}/parola-sifirla` }),
    }));
    assert.equal(blockedReset.status, 503);
    const blockedSignUp = await unconfiguredAuth.handler(new Request(`${origin}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Yeni", email: "new@example.test", password: newPassword }),
    }));
    assert.equal(blockedSignUp.status, 503);
  } finally {
    sqlite.close();
  }
});
