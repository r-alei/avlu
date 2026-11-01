import type { Database } from "./runtime.ts";
// Data-only, idempotent backfill. All tables are provisioned by schema migrations.
// Kept separate from migration SQL so existing feedback, QR codes and tokens never change.
export async function backfillLegacy(database:Database){
 const done=await database.prepare("SELECT id FROM data_migrations WHERE id='legacy-avlu-v1'").first();if(done)return;
 const now=Date.now();
 await database.batch([
  database.prepare("INSERT OR IGNORE INTO organizations (id,name,slug,created_at) SELECT 'org-avlu','Avlu','avlu',? WHERE NOT EXISTS (SELECT 1 FROM data_migrations WHERE id='legacy-avlu-v1')").bind(now),
  database.prepare("INSERT OR IGNORE INTO branches (id,organization_id,name,slug,table_count,created_at) SELECT 'avlu-moda','org-avlu','Moda şubesi','moda',MAX(12,COALESCE((SELECT MAX(table_number) FROM qr_links WHERE cafe_id='avlu-moda'),0)),? WHERE NOT EXISTS (SELECT 1 FROM data_migrations WHERE id='legacy-avlu-v1')").bind(now),
  database.prepare("INSERT OR IGNORE INTO branding (organization_id,primary_color,background_color,updated_at) SELECT 'org-avlu','#a52d51','#3f1d31',? WHERE NOT EXISTS (SELECT 1 FROM data_migrations WHERE id='legacy-avlu-v1')").bind(now),
  database.prepare("INSERT OR IGNORE INTO organization_plans (organization_id,plan,plan_until,updated_at) SELECT 'org-avlu','premium',NULL,? WHERE NOT EXISTS (SELECT 1 FROM data_migrations WHERE id='legacy-avlu-v1')").bind(now),
  database.prepare("INSERT OR IGNORE INTO memberships (user_id,organization_id,scope,role,email,created_at) SELECT user_id,'org-avlu','*','owner','',created_at FROM admin_members WHERE cafe_id='avlu-moda' AND NOT EXISTS (SELECT 1 FROM data_migrations WHERE id='legacy-avlu-v1')"),
  database.prepare("INSERT OR IGNORE INTO data_migrations (id,completed_at) VALUES ('legacy-avlu-v1',?)").bind(now),
 ]);
}
