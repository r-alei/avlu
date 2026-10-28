import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";
import { createLibsqlDatabase, migrateDatabase } from "../app/lib/runtime.ts";
import { branchRecipients, feedbackNotifier, notifyNewFeedback } from "../app/lib/notify.ts";

async function seeded() {
  const database = createLibsqlDatabase(createClient({ url: ":memory:" }));
  await migrateDatabase(database, file => readFileSync(file, "utf8"));
  const run = sql => database.prepare(sql).run();
  await run("INSERT INTO organizations (id,name,slug,created_at) VALUES ('o1','Kafe','kafe',1),('o2','Diger','diger',1)");
  await run("INSERT INTO branches (id,organization_id,name,slug,table_count,created_at) VALUES ('b1','o1','Merkez','merkez',5,1),('b2','o1','Sahil','sahil',5,1),('x1','o2','Merkez','merkez',5,1)");
  await run(`INSERT INTO auth_users (id,name,email,emailVerified,createdAt,updatedAt) VALUES ('u-owner','Sahip','Owner@Example.com',1,1,1)`);
  await run(`INSERT INTO memberships (user_id,organization_id,scope,role,email,created_at) VALUES
    ('u-owner','o1','*','owner','old-owner@example.com',1),
    ('u-manager','o1','b1','manager','manager@example.com',1),
    ('u-staff','o1','b1','staff','staff@example.com',1),
    ('u-other-branch','o1','b2','staff','sahil@example.com',1),
    ('u-other-org','o2','*','owner','rakip@example.com',1),
    ('u-legacy','o1','*','owner','',1)`);
  return database;
}

test("recipients are the branch team only: org owners plus branch members, current auth email preferred", async () => {
  const database = await seeded();
  const recipients = (await branchRecipients(database, "o1", "b1")).sort();
  assert.deepEqual(recipients, ["manager@example.com", "owner@example.com", "staff@example.com"]);
});

test("one email per recipient with the message, table and inbox link; failures do not stop others", async () => {
  const database = await seeded();
  const sent = [];
  const count = await notifyNewFeedback(database, "https://avlu.example.com", {
    organizationId: "o1", organization: "Kafe", branchId: "b1", branch: "Merkez",
    category: "Servis", message: "Sipariş <30 dk> gecikti", tableNumber: 4,
  }, async message => {
    if (message.to === "staff@example.com") throw new Error("smtp down");
    sent.push(message);
  });
  assert.equal(count, 2);
  assert.equal(sent.length, 2);
  for (const message of sent) {
    assert.equal(message.subject, "Yeni bildirim · Merkez · Servis");
    assert.ok(message.text.includes("Masa 4"));
    assert.ok(message.text.includes("https://avlu.example.com/isletme?sube=b1"));
    assert.ok(message.html.includes("Sipariş &lt;30 dk&gt; gecikti"));
  }
});

test("notifier is disabled without a public origin or SMTP", () => {
  const smtp = { SMTP_HOST: "mail.example.com", SMTP_USER: "a@example.com", SMTP_PASS: "x" };
  assert.equal(feedbackNotifier(smtp), undefined);
  assert.equal(feedbackNotifier({ AUTH_ORIGIN: "https://avlu.example.com" }), undefined);
  assert.equal(typeof feedbackNotifier({ ...smtp, AUTH_ORIGIN: "https://avlu.example.com" }), "function");
});
