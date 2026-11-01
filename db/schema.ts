import { sqliteTable, text, integer, blob, index, uniqueIndex, primaryKey } from "drizzle-orm/sqlite-core";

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
export const organizationPlans = sqliteTable("organization_plans", {
  // 'free' or 'premium'; a premium plan with a past plan_until counts as free. A missing row is free.
  organizationId:text("organization_id").primaryKey().references(()=>organizations.id),
  plan:text("plan").notNull().default("free"),planUntil:integer("plan_until"),updatedAt:integer("updated_at").notNull(),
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
export const authUsers = sqliteTable("auth_users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  username: text("username").unique(),
  email: text("email").notNull().unique(),
  emailVerified: integer("emailVerified", { mode: "boolean" }).notNull(),
  image: text("image"),
  createdAt: integer("createdAt", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp_ms" }).notNull(),
});
export const authSessions = sqliteTable("auth_sessions", {
  id: text("id").primaryKey(),
  expiresAt: integer("expiresAt", { mode: "timestamp_ms" }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: integer("createdAt", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp_ms" }).notNull(),
  ipAddress: text("ipAddress"),
  userAgent: text("userAgent"),
  userId: text("userId").notNull().references(() => authUsers.id, { onDelete: "cascade" }),
}, t => [index("auth_sessions_userId_idx").on(t.userId)]);
export const authAccounts = sqliteTable("auth_accounts", {
  id: text("id").primaryKey(),
  accountId: text("accountId").notNull(),
  providerId: text("providerId").notNull(),
  userId: text("userId").notNull().references(() => authUsers.id, { onDelete: "cascade" }),
  accessToken: text("accessToken"),
  refreshToken: text("refreshToken"),
  idToken: text("idToken"),
  accessTokenExpiresAt: integer("accessTokenExpiresAt", { mode: "timestamp_ms" }),
  refreshTokenExpiresAt: integer("refreshTokenExpiresAt", { mode: "timestamp_ms" }),
  scope: text("scope"),
  password: text("password"),
  createdAt: integer("createdAt", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp_ms" }).notNull(),
}, t => [index("auth_accounts_userId_idx").on(t.userId)]);
export const authVerifications = sqliteTable("auth_verifications", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: integer("expiresAt", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer("createdAt", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp_ms" }).notNull(),
}, t => [index("auth_verifications_identifier_idx").on(t.identifier)]);

// Small uploaded files (logos). Stored in the database because serverless hosts have no persistent disk.
export const files = sqliteTable("files", {
  key: text("key").primaryKey(), contentType: text("content_type").notNull(),
  etag: text("etag").notNull(), body: blob("body", { mode: "buffer" }).notNull(),
  createdAt: integer("created_at").notNull(),
});

// Verification/reset emails sent per address (hashed), for per-address resend limits.
export const authEmailSends = sqliteTable("auth_email_sends", {
  id: integer("id").primaryKey({ autoIncrement: true }), emailHash: text("email_hash").notNull(),
  sentAt: integer("sent_at").notNull(),
}, t => [index("auth_email_sends_hash_sent").on(t.emailHash, t.sentAt)]);
// Better Auth IP rate limits (rateLimit.storage = "database"): shared across serverless instances.
export const authRateLimits = sqliteTable("auth_rate_limits", {
  id: text("id").primaryKey(), key: text("key").notNull().unique(),
  count: integer("count").notNull(), lastRequest: integer("lastRequest").notNull(),
});

// Historical Rust username table; migration 0007 copies it to auth_users.username.
export const authUsernames = sqliteTable("auth_usernames", {
  username: text("username").primaryKey(),
  userId: text("user_id").notNull().unique().references(() => authUsers.id, { onDelete: "cascade" }),
});
