import { relations } from "drizzle-orm";
import { mysqlTable, varchar, json, timestamp, index } from "drizzle-orm/mysql-core";

import { user } from "./auth";

// ── Activity Logs ─────────────────────────────────────────────────────────────

export const activityLogs = mysqlTable(
  "activity_logs",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: varchar("user_id", { length: 36 }).references(() => user.id, {
      onDelete: "set null",
    }),
    action: varchar("action", { length: 100 }).notNull(),
    entityType: varchar("entity_type", { length: 50 }).notNull(),
    entityId: varchar("entity_id", { length: 36 }),
    details: json("details"),
    ipAddress: varchar("ip_address", { length: 45 }),
    createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
  },
  (t) => [
    index("logs_user_idx").on(t.userId),
    index("logs_entity_idx").on(t.entityType, t.entityId),
    index("logs_created_idx").on(t.createdAt),
  ],
);

export const activityLogRelations = relations(activityLogs, ({ one }) => ({
  user: one(user, {
    fields: [activityLogs.userId],
    references: [user.id],
  }),
}));
