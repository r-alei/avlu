import { sqliteTable, text, integer, index, uniqueIndex, primaryKey } from "drizzle-orm/sqlite-core";

export const feedback = sqliteTable("feedback", {
  id: text("id").primaryKey(), cafeId: text("cafe_id").notNull(),
  tokenHash: text("token_hash").notNull().unique(), category: text("category").notNull(),
  message: text("message").notNull(), tableNumber: integer("table_number"),
  status: integer("status").notNull().default(0), reply: text("reply").notNull().default(""),
  createdAt: integer("created_at").notNull(), updatedAt: integer("updated_at").notNull(),
}, t => [index("feedback_cafe_created").on(t.cafeId, t.createdAt)]);

export const feedbackEvents = sqliteTable("feedback_events", {
  id: text("id").primaryKey(), feedbackId: text("feedback_id").notNull().references(() => feedback.id),
  actorId: text("actor_id").notNull(), status: integer("status").notNull(),
  reply: text("reply").notNull(), createdAt: integer("created_at").notNull(),
});

export const qrLinks = sqliteTable("qr_links", {
  code: text("code").primaryKey(), cafeId: text("cafe_id").notNull(),
  tableNumber: integer("table_number").notNull(), createdAt: integer("created_at").notNull(),
}, t => [uniqueIndex("qr_cafe_table").on(t.cafeId,t.tableNumber)]);

export const adminMembers = sqliteTable("admin_members", {
  userId: text("user_id").primaryKey(), cafeId: text("cafe_id").notNull(), createdAt: integer("created_at").notNull(),
});

export const rateLimits = sqliteTable("rate_limits", {
  key: text("key").primaryKey(), hits: integer("hits").notNull(), expiresAt: integer("expires_at").notNull(),
});

export const organizations = sqliteTable("organizations", {
  id:text("id").primaryKey(), name:text("name").notNull(), slug:text("slug").notNull().unique(),
  createdAt:integer("created_at").notNull(),
});
export const branches = sqliteTable("branches", {
  // Existing feedback.cafe_id and qr_links.cafe_id remain the branch key.
  id:text("id").primaryKey(), organizationId:text("organization_id").notNull().references(()=>organizations.id),
  name:text("name").notNull(),slug:text("slug").notNull(),tableCount:integer("table_count").notNull(),
  createdAt:integer("created_at").notNull(),
},t=>[uniqueIndex("branch_organization_slug").on(t.organizationId,t.slug)]);
export const branding = sqliteTable("branding", {
  organizationId:text("organization_id").primaryKey().references(()=>organizations.id),
  primaryColor:text("primary_color").notNull(),backgroundColor:text("background_color").notNull(),
  logoKey:text("logo_key"),logoType:text("logo_type"),updatedAt:integer("updated_at").notNull(),
});
export const memberships = sqliteTable("memberships", {
  userId:text("user_id").notNull(),organizationId:text("organization_id").notNull().references(()=>organizations.id),
  // '*' is an organization-wide owner; other scopes are validated branch IDs.
  scope:text("scope").notNull(),role:text("role").notNull(),email:text("email").notNull(),
  createdAt:integer("created_at").notNull(),
},t=>[primaryKey({columns:[t.userId,t.organizationId,t.scope]})]);
export const invitations = sqliteTable("invitations", {
  id:text("id").primaryKey(),tokenHash:text("token_hash").notNull().unique(),
  organizationId:text("organization_id").notNull().references(()=>organizations.id),
  scope:text("scope").notNull(),role:text("role").notNull(),email:text("email").notNull(),
  createdBy:text("created_by").notNull(),createdAt:integer("created_at").notNull(),
  expiresAt:integer("expires_at").notNull(),acceptedBy:text("accepted_by"),acceptedAt:integer("accepted_at"),revokedAt:integer("revoked_at"),
});
export const platformAdmins = sqliteTable("platform_admins", {
  userId:text("user_id").primaryKey(),createdAt:integer("created_at").notNull(),
});
export const dataMigrations = sqliteTable("data_migrations", {
  id:text("id").primaryKey(),completedAt:integer("completed_at").notNull(),
});
