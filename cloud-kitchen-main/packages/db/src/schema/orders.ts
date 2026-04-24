import { relations } from "drizzle-orm";
import {
  mysqlTable,
  varchar,
  text,
  decimal,
  int,
  mysqlEnum,
  timestamp,
  index,
} from "drizzle-orm/mysql-core";

import { user } from "./auth";
import { menuItems } from "./kitchen";

// ── Customers ─────────────────────────────────────────────────────────────────

export const customers = mysqlTable(
  "customers",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    name: varchar("name", { length: 150 }).notNull(),
    email: varchar("email", { length: 255 }).unique(),
    phone: varchar("phone", { length: 20 }).notNull().unique(),
    address: text("address"),
    loyaltyPoints: int("loyalty_points").default(0).notNull(),
    createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { fsp: 3 })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [index("customers_phone_idx").on(t.phone)],
);

// ── Orders ────────────────────────────────────────────────────────────────────

export const orderStatusEnum = mysqlEnum("order_status", [
  "pending",
  "confirmed",
  "preparing",
  "ready",
  "out_for_delivery",
  "delivered",
  "cancelled",
]);

export const orderTypeEnum = mysqlEnum("order_type", ["dine_in", "takeaway", "delivery"]);

export const orders = mysqlTable(
  "orders",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    customerId: varchar("customer_id", { length: 36 })
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),
    assignedUserId: varchar("assigned_user_id", { length: 36 }).references(() => user.id, {
      onDelete: "set null",
    }),
    status: orderStatusEnum.notNull().default("pending"),
    orderType: orderTypeEnum.notNull().default("dine_in"),
    totalAmount: decimal("total_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    deliveryAddress: text("delivery_address"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { fsp: 3 })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    index("orders_customer_idx").on(t.customerId),
    index("orders_status_idx").on(t.status),
    index("orders_created_idx").on(t.createdAt),
  ],
);

// ── Order Items ───────────────────────────────────────────────────────────────

export const orderItems = mysqlTable(
  "order_items",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orderId: varchar("order_id", { length: 36 })
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    menuItemId: varchar("menu_item_id", { length: 36 })
      .notNull()
      .references(() => menuItems.id, { onDelete: "restrict" }),
    quantity: int("quantity").notNull(),
    unitPrice: decimal("unit_price", { precision: 10, scale: 2 }).notNull(),
    subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
  },
  (t) => [
    index("order_items_order_idx").on(t.orderId),
    index("order_items_menu_item_idx").on(t.menuItemId),
  ],
);

// ── Payments ──────────────────────────────────────────────────────────────────

export const paymentMethodEnum = mysqlEnum("payment_method", ["cash", "card", "online", "upi"]);
export const paymentStatusEnum = mysqlEnum("payment_status", [
  "pending",
  "completed",
  "failed",
  "refunded",
]);

export const payments = mysqlTable(
  "payments",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orderId: varchar("order_id", { length: 36 })
      .notNull()
      .unique()
      .references(() => orders.id, { onDelete: "restrict" }),
    method: paymentMethodEnum.notNull().default("cash"),
    status: paymentStatusEnum.notNull().default("pending"),
    amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
    transactionId: varchar("transaction_id", { length: 100 }),
    paidAt: timestamp("paid_at", { fsp: 3 }),
    createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { fsp: 3 })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [index("payments_status_idx").on(t.status)],
);

// ── Relations ─────────────────────────────────────────────────────────────────

export const customerRelations = relations(customers, ({ many }) => ({
  orders: many(orders),
}));

export const orderRelations = relations(orders, ({ one, many }) => ({
  customer: one(customers, {
    fields: [orders.customerId],
    references: [customers.id],
  }),
  assignedUser: one(user, {
    fields: [orders.assignedUserId],
    references: [user.id],
  }),
  items: many(orderItems),
  payment: one(payments, {
    fields: [orders.id],
    references: [payments.orderId],
  }),
}));

export const orderItemRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  menuItem: one(menuItems, {
    fields: [orderItems.menuItemId],
    references: [menuItems.id],
  }),
}));

export const paymentRelations = relations(payments, ({ one }) => ({
  order: one(orders, {
    fields: [payments.orderId],
    references: [orders.id],
  }),
}));
