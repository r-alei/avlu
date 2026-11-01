import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { sqliteDatabasePath } from "../app/lib/runtime.ts";

const quote = value => "'" + String(value).replaceAll("'", "''") + "'";

export function localSql(command) {
  const db = new DatabaseSync(sqliteDatabasePath());
  try {
    db.exec("PRAGMA busy_timeout = 5000;");
    db.exec(command);
  } finally {
    db.close();
  }
}

export async function localAuthSession(base) {
  const email = "seedy@sites.test";
  const password = randomBytes(24).toString("hex");
  const bootstrap = await fetch(`${base}/api/context?qr=invalid`);
  assert.equal(bootstrap.status, 404, "Legacy tenant bootstrap failed");
  localSql("DELETE FROM auth_users WHERE email='seedy@sites.test'");
  const signUp = await fetch(`${base}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Local Admin", username: "local_admin", email, password }),
  });
  assert.equal(signUp.status, 200, "Local test user sign-up failed");
  const { user } = await signUp.json();
  assert.ok(user?.id, "Missing user ID from sign-up");
  localSql(
    `UPDATE auth_users SET emailVerified=1 WHERE id=${quote(user.id)}; INSERT OR IGNORE INTO platform_admins (user_id,created_at) VALUES (${quote(user.id)},1); INSERT OR IGNORE INTO memberships (user_id,organization_id,scope,role,email,created_at) VALUES (${quote(user.id)},'org-avlu','*','owner','seedy@sites.test',1);`,
  );
  const signIn = await fetch(`${base}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(signIn.status, 200, "Local test user sign-in failed");
  const setCookie = signIn.headers.get("set-cookie") || "";
  const cookie = setCookie.split(";")[0];
  assert.ok(cookie.includes("="), "Missing session cookie");
  return { cookie, userId: user.id };
}
