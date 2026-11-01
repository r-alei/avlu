import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";
import { createDatabaseFileStore, createLibsqlDatabase, migrateDatabase } from "../app/lib/runtime.ts";

async function freshDatabase() {
  const client = createClient({ url: ":memory:" });
  const database = createLibsqlDatabase(client);
  const applied = await migrateDatabase(database, file => readFileSync(file, "utf8"));
  return { client, database, applied };
}

test("libSQL adapter migrates an empty database once", async () => {
  const { database, applied } = await freshDatabase();
  assert.equal(applied.length, 8);
  assert.deepEqual(await migrateDatabase(database, file => readFileSync(file, "utf8")), []);
  const tables = (await database.prepare("SELECT name FROM sqlite_master WHERE type='table'").all()).results.map(r => r.name);
  for (const table of ["feedback", "organizations", "auth_users", "files", "organization_plans", "auth_usernames"]) assert.ok(tables.includes(table), table);
});

test("libSQL adapter maps rows, first(), raw() and change counts", async () => {
  const { database } = await freshDatabase();
  const insert = database.prepare("INSERT OR IGNORE INTO rate_limits (key,hits,expires_at) VALUES (?,?,?)");
  assert.equal((await insert.bind("k", 1, 10).run()).meta.changes, 1);
  assert.equal((await insert.bind("k", 1, 10).run()).meta.changes, 0, "INSERT OR IGNORE reports no change");
  assert.deepEqual(await database.prepare("SELECT key,hits FROM rate_limits WHERE key=?").bind("k").first(), { key: "k", hits: 1 });
  assert.equal(await database.prepare("SELECT hits FROM rate_limits").first("hits"), 1);
  assert.deepEqual(await database.prepare("SELECT key,hits FROM rate_limits").raw(), [["k", 1]]);
  assert.equal(await database.prepare("SELECT * FROM rate_limits WHERE key=?").bind("none").first(), null);
});

test("libSQL batch is atomic and changes() works across its statements", async () => {
  const { database } = await freshDatabase();
  const put = (key, count) => database.prepare("INSERT INTO rate_limits (key,hits,expires_at) VALUES (?,?,0)").bind(key, count);
  await assert.rejects(database.batch([put("a", 1), put("a", 2)]));
  assert.equal(await database.prepare("SELECT COUNT(*) AS n FROM rate_limits").first("n"), 0, "failed batch rolls back");
  await database.batch([
    database.prepare("INSERT OR IGNORE INTO rate_limits (key,hits,expires_at) VALUES ('b',1,0)"),
    database.prepare("INSERT INTO rate_limits (key,hits,expires_at) SELECT 'c',1,0 WHERE changes()=1"),
    database.prepare("INSERT OR IGNORE INTO rate_limits (key,hits,expires_at) VALUES ('b',1,0)"),
    database.prepare("INSERT INTO rate_limits (key,hits,expires_at) SELECT 'd',1,0 WHERE changes()=1"),
  ]);
  const keys = (await database.prepare("SELECT key FROM rate_limits ORDER BY key").all()).results.map(r => r.key);
  assert.deepEqual(keys, ["b", "c"]);
});

test("database file store round-trips binary logos", async () => {
  const { database } = await freshDatabase();
  const files = createDatabaseFileStore(database);
  const bytes = new Uint8Array([137, 80, 78, 71, 0, 255]);
  await files.put("logos/org/x", bytes, "image/png");
  const stored = await files.get("logos/org/x");
  assert.ok(stored);
  assert.deepEqual([...stored.body], [...bytes]);
  assert.equal(stored.contentType, "image/png");
  assert.match(stored.etag, /^"[0-9a-f]{32}"$/);
  await files.delete("logos/org/x");
  assert.equal(await files.get("logos/org/x"), null);
});

test("Better Auth sign-up, verification, sign-in and password reset work on the libSQL adapter", async () => {
  const { randomBytes } = await import("node:crypto");
  const { createSessionAuth } = await import("../app/lib/session-auth.ts");
  const { applicationUser } = await import("../app/lib/session-user.ts");
  const { database } = await freshDatabase();
  const origin = "http://127.0.0.1:5173";
  let verificationURL = "", resetURL = "";
  const auth = createSessionAuth({
    database, baseURL: origin, secret: randomBytes(32).toString("hex"),
    async sendVerificationEmail({ url }) { verificationURL = url; },
    async sendResetPassword({ url }) { resetURL = url; },
  });
  const post = (route, body, headers = {}) => auth.handler(new Request(`${origin}/api/auth/${route}`, {
    method: "POST", headers: { Origin: origin, "Content-Type": "application/json", ...headers }, body: JSON.stringify(body),
  }));
  const email = "owner@example.test", password = randomBytes(18).toString("hex");
  assert.equal((await post("sign-up/email", { name: "Kafe Sahibi", username: "Cafe.Owner", email, password })).status, 200);
  assert.equal((await post("sign-in/email", { email, password })).status, 403, "unverified sign-in is refused");
  assert.equal((await post("sign-in/username", { username: "CAFE.OWNER", password })).status, 403);
  assert.ok([200, 302].includes((await auth.handler(new Request(verificationURL))).status));
  const signIn = await post("sign-in/email", { email, password });
  assert.equal(signIn.status, 200);
  const user = (await signIn.clone().json()).user;
  assert.equal(user.username, "cafe.owner", "Email login returns the username chosen at signup");
  const usernameLogin = await post("sign-in/username", { username: "CAFE.OWNER", password });
  assert.equal(usernameLogin.status, 200);
  assert.equal((await usernameLogin.json()).user.id, user.id);
  assert.equal((await post("sign-in/username", { username: "cafe.owner", password: "wrong-password" })).status, 401);
  const duplicate = await post("sign-up/email", { name: "Other", username: "CAFE.OWNER", email: "other@example.test", password });
  assert.equal((await duplicate.json()).code, "USERNAME_IS_ALREADY_TAKEN");
  const cookie = (signIn.headers.get("set-cookie") || "").split(";")[0];
  assert.equal(applicationUser(await auth.api.getSession({ headers: new Headers({ Cookie: cookie }) }))?.email, email);

  assert.equal((await post("request-password-reset", { email, redirectTo: `${origin}/parola-sifirla` })).status, 200);
  const callback = await auth.handler(new Request(resetURL));
  const token = new URL(callback.headers.get("location") || "", origin).searchParams.get("token");
  const newPassword = randomBytes(18).toString("hex");
  assert.equal((await post("reset-password", { token, newPassword })).status, 200);
  assert.equal(applicationUser(await auth.api.getSession({ headers: new Headers({ Cookie: cookie }) })), null, "reset revokes sessions");
  assert.equal((await post("sign-in/email", { email, password: newPassword })).status, 200);
});

test("publicOrigin normalizes AUTH_ORIGIN and falls back to the Vercel production domain", async () => {
  const { publicOrigin } = await import("../app/lib/runtime.ts");
  assert.equal(publicOrigin({}), undefined, "local runs stay on loopback mode");
  assert.equal(publicOrigin({ AUTH_ORIGIN: "https://avlu.example.com/" }), "https://avlu.example.com");
  assert.equal(publicOrigin({ AUTH_ORIGIN: " avlu.example.com " }), "https://avlu.example.com");
  assert.equal(publicOrigin({ AUTH_ORIGIN: "https://Avlu.Example.com/giris" }), "https://avlu.example.com");
  assert.equal(publicOrigin({ VERCEL_PROJECT_PRODUCTION_URL: "avlu-abc.vercel.app" }), "https://avlu-abc.vercel.app");
  assert.equal(publicOrigin({ AUTH_ORIGIN: "https://avlu.repetion.com", VERCEL_PROJECT_PRODUCTION_URL: "avlu-abc.vercel.app" }), "https://avlu.repetion.com");
});


test("shared username migration preserves Rust usernames and existing accounts", async () => {
  const database = createLibsqlDatabase(createClient({ url: ":memory:" }));
  for (const file of ["0000_happy_butterfly.sql", "0001_windy_wallop.sql", "0002_omniscient_blue_marvel.sql", "0003_stored_files.sql", "0004_auth_limits.sql", "0005_organization_plans.sql", "0006_auth_usernames.sql"]) {
    await database.exec(readFileSync("drizzle/" + file, "utf8"));
  }
  await database.prepare("INSERT INTO auth_users (id,name,email,emailVerified,createdAt,updatedAt) VALUES ('existing','Existing','existing@example.test',1,1,1),('legacy','Legacy','legacy@example.test',1,1,1)").run();
  await database.prepare("INSERT INTO auth_usernames (username,user_id) VALUES ('existing.name','existing')").run();
  assert.deepEqual(await migrateDatabase(database, file => readFileSync(file, "utf8")), ["drizzle/0007_shared_username.sql"]);
  assert.equal((await database.prepare("SELECT username FROM auth_users WHERE id='existing'").first()).username, "existing.name");
  assert.equal((await database.prepare("SELECT username FROM auth_users WHERE id='legacy'").first()).username, null);
  assert.deepEqual(await migrateDatabase(database, file => readFileSync(file, "utf8")), []);
});
