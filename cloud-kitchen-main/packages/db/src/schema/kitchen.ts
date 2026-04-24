import { relations } from "drizzle-orm";
import {
  mysqlTable,
  varchar,
  text,
  decimal,
  int,
  boolean,
  timestamp,
  index,
  primaryKey,
} from "drizzle-orm/mysql-core";

// ── Menu Categories ───────────────────────────────────────────────────────────

export const menuCategories = mysqlTable("menu_categories", {
  id: varchar("id", { length: 36 }).primaryKey(),
  name: varchar("name", { length: 100 }).notNull().unique(),
  description: text("description"),
  sortOrder: int("sort_order").default(0).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { fsp: 3 })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

// ── Menu Items ────────────────────────────────────────────────────────────────

export const menuItems = mysqlTable(
  "menu_items",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    categoryId: varchar("category_id", { length: 36 })
      .notNull()
      .references(() => menuCategories.id, { onDelete: "restrict" }),
    name: varchar("name", { length: 150 }).notNull(),
    description: text("description"),
    price: decimal("price", { precision: 10, scale: 2 }).notNull(),
    preparationTime: int("preparation_time").default(15).notNull(), // minutes
    isAvailable: boolean("is_available").default(true).notNull(),
    imageUrl: text("image_url"),
    createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { fsp: 3 })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [index("menu_items_category_idx").on(t.categoryId)],
);

// ── Ingredients ───────────────────────────────────────────────────────────────

export const ingredients = mysqlTable("ingredients", {
  id: varchar("id", { length: 36 }).primaryKey(),
  name: varchar("name", { length: 100 }).notNull().unique(),
  unit: varchar("unit", { length: 20 }).notNull(), // kg, g, L, ml, units, dozen
  costPerUnit: decimal("cost_per_unit", { precision: 10, scale: 2 }).notNull(),
  createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { fsp: 3 })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

// ── Menu Item Ingredients (Many-to-Many) ──────────────────────────────────────

export const menuItemIngredients = mysqlTable(
  "menu_item_ingredients",
  {
    menuItemId: varchar("menu_item_id", { length: 36 })
      .notNull()
      .references(() => menuItems.id, { onDelete: "cascade" }),
    ingredientId: varchar("ingredient_id", { length: 36 })
      .notNull()
      .references(() => ingredients.id, { onDelete: "restrict" }),
    q: decimal("quantity", { precision: 10, scale: 3 }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.menuItemId, t.ingredientId] }),
    index("mii_ingredient_idx").on(t.ingredientId),
  ],
);

// ── Suppliers ─────────────────────────────────────────────────────────────────

export const suppliers = mysqlTable("suppliers", {
  id: varchar("id", { length: 36 }).primaryKey(),
  name: varchar("name", { length: 150 }).notNull(),
  contactPerson: varchar("contact_person", { length: 150 }),
  email: varchar("email", { length: 255 }),
  phone: varchar("phone", { length: 20 }),
  address: text("address"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { fsp: 3 })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

// ── Inventory ─────────────────────────────────────────────────────────────────

export const inventory = mysqlTable(
  "inventory",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    ingredientId: varchar("ingredient_id", { length: 36 })
      .notNull()
      .unique()
      .references(() => ingredients.id, { onDelete: "restrict" }),
    supplierId: varchar("supplier_id", { length: 36 }).references(() => suppliers.id, {
      onDelete: "set null",
    }),
    currentStock: decimal("current_stock", { precision: 10, scale: 3 }).notNull().default("0"),
    minimumStock: decimal("minimum_stock", { precision: 10, scale: 3 }).notNull().default("10"),
    lastRestockedAt: timestamp("last_restocked_at", { fsp: 3 }),
    updatedAt: timestamp("updated_at", { fsp: 3 })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [index("inventory_supplier_idx").on(t.supplierId)],
);

// ── Relations ─────────────────────────────────────────────────────────────────

export const menuCategoryRelations = relations(menuCategories, ({ many }) => ({
  menuItems: many(menuItems),
}));

export const menuItemRelations = relations(menuItems, ({ one, many }) => ({
  category: one(menuCategories, {
    fields: [menuItems.categoryId],
    references: [menuCategories.id],
  }),
  ingredients: many(menuItemIngredients),
}));

export const ingredientRelations = relations(ingredients, ({ many, one }) => ({
  menuItems: many(menuItemIngredients),
  inventory: one(inventory, {
    fields: [ingredients.id],
    references: [inventory.ingredientId],
  }),
}));

export const menuItemIngredientRelations = relations(menuItemIngredients, ({ one }) => ({
  menuItem: one(menuItems, {
    fields: [menuItemIngredients.menuItemId],
    references: [menuItems.id],
  }),
  ingredient: one(ingredients, {
    fields: [menuItemIngredients.ingredientId],
    references: [ingredients.id],
  }),
}));

export const supplierRelations = relations(suppliers, ({ many }) => ({
  inventory: many(inventory),
}));

export const inventoryRelations = relations(inventory, ({ one }) => ({
  ingredient: one(ingredients, {
    fields: [inventory.ingredientId],
    references: [ingredients.id],
  }),
  supplier: one(suppliers, {
    fields: [inventory.supplierId],
    references: [suppliers.id],
  }),
}));
