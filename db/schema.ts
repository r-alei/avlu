import { sqliteTable, text, integer, index, uniqueIndex } from "drizzle-orm/sqlite-core";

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
