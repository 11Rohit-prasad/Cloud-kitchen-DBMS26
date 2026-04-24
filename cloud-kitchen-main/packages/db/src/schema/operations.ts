import { relations } from "drizzle-orm";
import { mysqlTable, varchar, text, mysqlEnum, timestamp, index } from "drizzle-orm/mysql-core";

import { user } from "./auth";
import { orders } from "./orders";

// ── Kitchen Tasks ─────────────────────────────────────────────────────────────

export const kitchenTaskStatusEnum = mysqlEnum("kitchen_task_status", [
  "queued",
  "in_progress",
  "completed",
  "cancelled",
]);

export const kitchenTaskPriorityEnum = mysqlEnum("kitchen_task_priority", [
  "low",
  "normal",
  "high",
  "urgent",
]);

export const kitchenTasks = mysqlTable(
  "kitchen_tasks",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orderId: varchar("order_id", { length: 36 })
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    assignedToUserId: varchar("assigned_to_user_id", { length: 36 }).references(() => user.id, {
      onDelete: "set null",
    }),
    status: kitchenTaskStatusEnum.notNull().default("queued"),
    priority: kitchenTaskPriorityEnum.notNull().default("normal"),
    startedAt: timestamp("started_at", { fsp: 3 }),
    completedAt: timestamp("completed_at", { fsp: 3 }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { fsp: 3 })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    index("kitchen_tasks_order_idx").on(t.orderId),
    index("kitchen_tasks_status_idx").on(t.status),
    index("kitchen_tasks_assigned_idx").on(t.assignedToUserId),
  ],
);

// ── Delivery Assignments ──────────────────────────────────────────────────────

export const deliveryStatusEnum = mysqlEnum("delivery_status", [
  "assigned",
  "picked_up",
  "in_transit",
  "delivered",
  "failed",
]);

export const deliveryAssignments = mysqlTable(
  "delivery_assignments",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orderId: varchar("order_id", { length: 36 })
      .notNull()
      .unique()
      .references(() => orders.id, { onDelete: "cascade" }),
    deliveryUserId: varchar("delivery_user_id", { length: 36 })
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    status: deliveryStatusEnum.notNull().default("assigned"),
    deliveryAddress: text("delivery_address").notNull(),
    assignedAt: timestamp("assigned_at", { fsp: 3 }).defaultNow().notNull(),
    pickedUpAt: timestamp("picked_up_at", { fsp: 3 }),
    deliveredAt: timestamp("delivered_at", { fsp: 3 }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { fsp: 3 })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    index("delivery_user_idx").on(t.deliveryUserId),
    index("delivery_status_idx").on(t.status),
  ],
);

// ── Relations ─────────────────────────────────────────────────────────────────

export const kitchenTaskRelations = relations(kitchenTasks, ({ one }) => ({
  order: one(orders, {
    fields: [kitchenTasks.orderId],
    references: [orders.id],
  }),
  assignedTo: one(user, {
    fields: [kitchenTasks.assignedToUserId],
    references: [user.id],
  }),
}));

export const deliveryAssignmentRelations = relations(deliveryAssignments, ({ one }) => ({
  order: one(orders, {
    fields: [deliveryAssignments.orderId],
    references: [orders.id],
  }),
  deliveryUser: one(user, {
    fields: [deliveryAssignments.deliveryUserId],
    references: [user.id],
  }),
}));
