/**
 * Seed script for Cloud Kitchen Operations Management System
 * Creates realistic sample data for demonstration and testing.
 *
 * Usage: bun run packages/db/src/seed.ts
 */

import { randomUUID } from "crypto";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins";
import { env } from "@cloud-kitchen/env/server";
import { db } from "./index";
import * as authSchema from "./schema/auth";
import {
  user,
  menuCategories,
  menuItems,
  ingredients,
  menuItemIngredients,
  suppliers,
  inventory,
  customers,
  orders,
  orderItems,
  kitchenTasks,
  payments,
  activityLogs,
} from "./schema";
import { sql } from "drizzle-orm";

// ── Helpers ───────────────────────────────────────────────────────────────────

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

function rand(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

function randInt(min: number, max: number) {
  return Math.floor(rand(min, max + 1));
}

function subDays(d: Date, days: number) {
  const r = new Date(d);
  r.setDate(r.getDate() - days);
  return r;
}

// Minimal auth instance used only by the seed — avoids importing @cloud-kitchen/auth
// which would create a circular dependency (auth → db → auth).
const seedAuth = betterAuth({
  database: drizzleAdapter(db, { provider: "mysql", schema: authSchema }),
  emailAndPassword: { enabled: true },
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  user: {
    additionalFields: {
      role: { type: "string", required: false, defaultValue: "kitchen_staff", input: false },
    },
  },
  plugins: [admin({ defaultRole: "kitchen_staff", adminRoles: ["admin"] })],
});

// ── 1. Users (staff) ──────────────────────────────────────────────────────────

async function seedUsers() {
  console.log("👤 Seeding users…");

  const staffData = [
    // Admin
    { name: "Ravi Kumar", email: "ravi.admin@cloudkitchen.in", role: "admin" },
    // Kitchen Staff
    { name: "Pooja Sharma", email: "pooja.kitchen@cloudkitchen.in", role: "kitchen_staff" },
    { name: "Arjun Nair", email: "arjun.kitchen@cloudkitchen.in", role: "kitchen_staff" },
    { name: "Meena Patel", email: "meena.kitchen@cloudkitchen.in", role: "kitchen_staff" },
    { name: "Rahul Singh", email: "rahul.kitchen@cloudkitchen.in", role: "kitchen_staff" },
    { name: "Sunita Rao", email: "sunita.kitchen@cloudkitchen.in", role: "kitchen_staff" },
    // Inventory Managers
    { name: "Kiran Joshi", email: "kiran.inv@cloudkitchen.in", role: "inventory_manager" },
    { name: "Priya Mehta", email: "priya.inv@cloudkitchen.in", role: "inventory_manager" },
    // Delivery Staff
    { name: "Suresh Yadav", email: "suresh.del@cloudkitchen.in", role: "delivery_staff" },
    { name: "Amit Verma", email: "amit.del@cloudkitchen.in", role: "delivery_staff" },
    { name: "Ritu Gupta", email: "ritu.del@cloudkitchen.in", role: "delivery_staff" },
    { name: "Deepak Tiwari", email: "deepak.del@cloudkitchen.in", role: "delivery_staff" },
    { name: "Neha Saxena", email: "neha.del@cloudkitchen.in", role: "delivery_staff" },
    { name: "Vikram Bose", email: "vikram.del@cloudkitchen.in", role: "delivery_staff" },
  ];

  const userIds: string[] = [];

  for (const staff of staffData) {
    try {
      const res = await seedAuth.api.signUpEmail({
        body: {
          name: staff.name,
          email: staff.email,
          password: "Password123!",
        },
      });

      if (res.user) {
        await db
          .update(user)
          .set({ role: staff.role })
          .where(sql`email = ${staff.email}`);
        userIds.push(res.user.id);
        console.log(`  ✓ ${staff.name} (${staff.role})`);
      }
    } catch {
      // User already exists — just fetch their id
      const existing = await db.query.user.findFirst({
        where: (u) => sql`${u.email} = ${staff.email}`,
      });
      if (existing) userIds.push(existing.id);
    }
  }

  return userIds;
}

// ── 2. Customers ──────────────────────────────────────────────────────────────

async function seedCustomers() {
  console.log("🧑‍💼 Seeding customers…");

  const names = [
    "Ananya Iyer",
    "Rajesh Khanna",
    "Priyanka Chopra",
    "Mohit Agarwal",
    "Shruti Haasan",
    "Vivek Oberoi",
    "Kavya Reddy",
    "Santosh Kumar",
    "Divya Menon",
    "Harsh Malhotra",
    "Sanjana Bhat",
    "Nikhil Sinha",
    "Rekha Pillai",
    "Arjun Kapoor",
    "Sneha Desai",
    "Aditya Thakur",
    "Preeti Garg",
    "Rahul Dravid",
    "Simran Kaur",
    "Akash Mishra",
    "Tanvi Shah",
    "Siddharth Rao",
    "Pallavi Nair",
    "Karan Johar",
    "Asha Bhosle",
    "Mithun Chakraborty",
    "Vidya Balan",
    "Ajay Devgn",
    "Sonam Kapoor",
    "Ranbir Kapoor",
    "Alia Bhatt",
    "Varun Dhawan",
    "Deepika Padukone",
    "Shahid Kapoor",
    "Shraddha Kapoor",
    "Tiger Shroff",
    "Katrina Kaif",
    "Hrithik Roshan",
    "Salman Khan",
    "Amitabh Bachchan",
    "Madhuri Dixit",
    "Juhi Chawla",
    "Kajol Mukherjee",
    "Rani Mukherji",
    "Preity Zinta",
    "Sushmita Sen",
    "Bipasha Basu",
    "Celina Jaitley",
    "Dia Mirza",
    "Lara Dutta",
  ];

  const customerIds: string[] = [];

  for (let i = 0; i < 50; i++) {
    const id = randomUUID();
    const name = names[i] ?? `Customer ${i + 1}`;
    const phone = `98${String(i).padStart(2, "0")}${randInt(100000, 999999)}`;

    await db.insert(customers).values({
      id,
      name,
      email: `${name.toLowerCase().replace(/ /g, ".")}@example.in`,
      phone,
      address: `${randInt(1, 999)} ${pick(["MG Road", "Brigade Road", "Residency Road", "Vittal Mallya Road", "Church Street", "Cunningham Road"])}, Bangalore - ${600000 + randInt(1, 99)}`,
      loyaltyPoints: randInt(0, 500),
    });

    customerIds.push(id);
  }

  console.log(`  ✓ ${customerIds.length} customers`);
  return customerIds;
}

// ── 3. Suppliers ──────────────────────────────────────────────────────────────

async function seedSuppliers() {
  console.log("🏭 Seeding suppliers…");

  const data = [
    {
      name: "FreshFarm Produce",
      contactPerson: "Sunil Aggarwal",
      email: "supply@freshfarm.in",
      phone: "9876543210",
      address: "APMC Market, Vashi, Navi Mumbai",
    },
    {
      name: "Metro Cash & Carry",
      contactPerson: "Rajiv Gupta",
      email: "b2b@metro.in",
      phone: "9812345678",
      address: "Old Airport Road, Bangalore",
    },
    {
      name: "BigBasket B2B",
      contactPerson: "Neha Rastogi",
      email: "b2b@bigbasket.com",
      phone: "9987654321",
      address: "HSR Layout, Bangalore",
    },
    {
      name: "Dairy Best",
      contactPerson: "Kishor Patel",
      email: "orders@dairybest.in",
      phone: "9765432109",
      address: "Peenya Industrial Area, Bangalore",
    },
    {
      name: "Spice Route Wholesalers",
      contactPerson: "Hamid Khan",
      email: "info@spiceroute.in",
      phone: "9654321098",
      address: "Chickpet, Bangalore",
    },
  ];

  const ids: string[] = [];
  for (const s of data) {
    const id = randomUUID();
    await db.insert(suppliers).values({ id, ...s });
    ids.push(id);
  }

  console.log(`  ✓ ${ids.length} suppliers`);
  return ids;
}

// ── 4. Menu Categories ────────────────────────────────────────────────────────

async function seedMenuCategories() {
  console.log("📂 Seeding menu categories…");

  const cats = [
    { name: "Starters", description: "Appetizers and snacks", sortOrder: 1 },
    { name: "Main Course", description: "North and South Indian mains", sortOrder: 2 },
    { name: "Biryani & Rice", description: "Aromatic rice dishes", sortOrder: 3 },
    { name: "Breads", description: "Tandoor breads", sortOrder: 4 },
    { name: "Desserts", description: "Indian sweets and desserts", sortOrder: 5 },
    { name: "Beverages", description: "Hot and cold drinks", sortOrder: 6 },
  ];

  const ids: string[] = [];
  for (const c of cats) {
    const id = randomUUID();
    await db.insert(menuCategories).values({ id, ...c });
    ids.push(id);
  }

  console.log(`  ✓ ${ids.length} categories`);
  return ids;
}

// ── 5. Ingredients ────────────────────────────────────────────────────────────

async function seedIngredients() {
  console.log("🥕 Seeding ingredients…");

  const data = [
    { name: "Chicken Breast", unit: "kg", costPerUnit: "180" },
    { name: "Mutton", unit: "kg", costPerUnit: "450" },
    { name: "Paneer", unit: "kg", costPerUnit: "280" },
    { name: "Basmati Rice", unit: "kg", costPerUnit: "95" },
    { name: "Whole Wheat Flour", unit: "kg", costPerUnit: "45" },
    { name: "Maida", unit: "kg", costPerUnit: "38" },
    { name: "Tomato", unit: "kg", costPerUnit: "40" },
    { name: "Onion", unit: "kg", costPerUnit: "30" },
    { name: "Garlic", unit: "kg", costPerUnit: "120" },
    { name: "Ginger", unit: "kg", costPerUnit: "80" },
    { name: "Green Chilli", unit: "kg", costPerUnit: "60" },
    { name: "Butter", unit: "kg", costPerUnit: "420" },
    { name: "Cream", unit: "L", costPerUnit: "140" },
    { name: "Yogurt", unit: "kg", costPerUnit: "80" },
    { name: "Milk", unit: "L", costPerUnit: "65" },
    { name: "Cooking Oil", unit: "L", costPerUnit: "110" },
    { name: "Cumin Seeds", unit: "kg", costPerUnit: "320" },
    { name: "Cardamom", unit: "kg", costPerUnit: "1800" },
    { name: "Coriander Powder", unit: "kg", costPerUnit: "160" },
    { name: "Garam Masala", unit: "kg", costPerUnit: "350" },
    { name: "Saffron", unit: "g", costPerUnit: "12" },
    { name: "Turmeric", unit: "kg", costPerUnit: "150" },
    { name: "Red Chilli Powder", unit: "kg", costPerUnit: "280" },
    { name: "Salt", unit: "kg", costPerUnit: "20" },
    { name: "Sugar", unit: "kg", costPerUnit: "42" },
    { name: "Rose Water", unit: "L", costPerUnit: "180" },
    { name: "Lemon", unit: "kg", costPerUnit: "55" },
    { name: "Coriander Leaves", unit: "kg", costPerUnit: "60" },
    { name: "Mint Leaves", unit: "kg", costPerUnit: "70" },
    { name: "Cashews", unit: "kg", costPerUnit: "850" },
  ];

  const ids: string[] = [];
  for (const d of data) {
    const id = randomUUID();
    await db.insert(ingredients).values({ id, ...d });
    ids.push(id);
  }

  console.log(`  ✓ ${ids.length} ingredients`);
  return ids;
}

// ── 6. Inventory ──────────────────────────────────────────────────────────────

async function seedInventory(ingredientIds: string[], supplierIds: string[]) {
  console.log("📦 Seeding inventory…");

  const stockData = [
    [12.5, 5],
    [8.0, 3],
    [6.5, 2],
    [25.0, 10],
    [15.0, 8],
    [12.0, 6],
    [20.0, 8],
    [18.0, 8],
    [3.5, 2],
    [4.0, 2],
    [2.5, 1],
    [5.0, 2],
    [8.0, 3],
    [10.0, 4],
    [20.0, 8],
    [15.0, 6],
    [1.5, 1],
    [0.5, 0.5],
    [2.0, 1],
    [1.8, 1],
    [50.0, 30],
    [2.5, 1],
    [2.0, 1],
    [10.0, 4],
    [5.0, 2],
    [3.0, 1],
    [8.0, 3],
    [2.0, 1],
    [1.5, 1],
    [3.0, 1.5],
  ];

  for (let i = 0; i < ingredientIds.length; i++) {
    const id = randomUUID();
    const [current = 10, minimum = 3] = stockData[i] ?? [10, 3];
    await db.insert(inventory).values({
      id,
      ingredientId: ingredientIds[i]!,
      supplierId: pick(supplierIds),
      currentStock: (current * (0.6 + Math.random() * 0.8)).toFixed(3),
      minimumStock: minimum.toFixed(3),
      lastRestockedAt: subDays(new Date(), randInt(1, 14)),
    });
  }

  console.log(`  ✓ ${ingredientIds.length} inventory records`);
}

// ── 7. Menu Items ─────────────────────────────────────────────────────────────

async function seedMenuItems(categoryIds: string[], ingredientIds: string[]) {
  console.log("🍽️  Seeding menu items…");

  // categoryIds: [starters, main, biryani, breads, desserts, beverages]
  const [starterCat, mainCat, biryaniCat, breadCat, dessertCat, bevCat] = categoryIds;

  const items = [
    // Starters
    {
      cat: starterCat!,
      name: "Chicken Tikka",
      price: "280",
      prep: 20,
      ingIdxs: [0, 13, 9, 8, 22, 19],
    },
    {
      cat: starterCat!,
      name: "Paneer Tikka",
      price: "240",
      prep: 15,
      ingIdxs: [2, 13, 9, 8, 22, 19],
    },
    {
      cat: starterCat!,
      name: "Veg Spring Roll",
      price: "180",
      prep: 12,
      ingIdxs: [5, 6, 7, 23, 15],
    },
    {
      cat: starterCat!,
      name: "Chicken Seekh Kebab",
      price: "320",
      prep: 25,
      ingIdxs: [0, 7, 9, 8, 22, 19, 27],
    },
    { cat: starterCat!, name: "Samosa (2 pcs)", price: "80", prep: 10, ingIdxs: [4, 7, 10, 23] },
    // Main Course
    {
      cat: mainCat!,
      name: "Butter Chicken",
      price: "380",
      prep: 25,
      ingIdxs: [0, 6, 7, 11, 12, 9, 8, 19, 21],
    },
    {
      cat: mainCat!,
      name: "Paneer Butter Masala",
      price: "340",
      prep: 20,
      ingIdxs: [2, 6, 11, 12, 9, 8, 19],
    },
    {
      cat: mainCat!,
      name: "Dal Makhani",
      price: "260",
      prep: 30,
      ingIdxs: [11, 12, 6, 7, 9, 8, 21],
    },
    {
      cat: mainCat!,
      name: "Chicken Kadai",
      price: "360",
      prep: 25,
      ingIdxs: [0, 6, 7, 9, 8, 10, 22],
    },
    {
      cat: mainCat!,
      name: "Mutton Rogan Josh",
      price: "480",
      prep: 40,
      ingIdxs: [1, 6, 7, 9, 8, 19, 22],
    },
    { cat: mainCat!, name: "Palak Paneer", price: "300", prep: 20, ingIdxs: [2, 11, 9, 8, 22, 21] },
    {
      cat: mainCat!,
      name: "Shahi Paneer",
      price: "320",
      prep: 20,
      ingIdxs: [2, 11, 12, 29, 19, 17],
    },
    {
      cat: mainCat!,
      name: "Chicken Chettinad",
      price: "400",
      prep: 35,
      ingIdxs: [0, 6, 7, 9, 8, 18, 19, 16],
    },
    // Biryani
    {
      cat: biryaniCat!,
      name: "Chicken Biryani",
      price: "350",
      prep: 45,
      ingIdxs: [0, 3, 13, 17, 18, 20, 7, 8, 9],
    },
    {
      cat: biryaniCat!,
      name: "Mutton Biryani",
      price: "450",
      prep: 50,
      ingIdxs: [1, 3, 13, 17, 18, 20, 7, 8, 9],
    },
    {
      cat: biryaniCat!,
      name: "Veg Biryani",
      price: "280",
      prep: 35,
      ingIdxs: [3, 13, 17, 18, 7, 8, 9],
    },
    {
      cat: biryaniCat!,
      name: "Egg Biryani",
      price: "300",
      prep: 35,
      ingIdxs: [3, 13, 17, 18, 7, 8, 9],
    },
    // Breads
    { cat: breadCat!, name: "Butter Naan", price: "60", prep: 8, ingIdxs: [5, 11, 13, 14] },
    { cat: breadCat!, name: "Tandoori Roti", price: "40", prep: 5, ingIdxs: [4, 23] },
    { cat: breadCat!, name: "Garlic Naan", price: "80", prep: 8, ingIdxs: [5, 8, 11, 27] },
    { cat: breadCat!, name: "Laccha Paratha", price: "70", prep: 10, ingIdxs: [4, 15, 11] },
    { cat: breadCat!, name: "Kulcha", price: "75", prep: 10, ingIdxs: [5, 14, 11] },
    // Desserts
    { cat: dessertCat!, name: "Gulab Jamun", price: "120", prep: 5, ingIdxs: [14, 24, 25, 17] },
    { cat: dessertCat!, name: "Rasmalai", price: "150", prep: 5, ingIdxs: [2, 14, 24, 25, 17] },
    { cat: dessertCat!, name: "Kheer", price: "130", prep: 20, ingIdxs: [3, 14, 24, 17, 29] },
    // Beverages
    { cat: bevCat!, name: "Mango Lassi", price: "120", prep: 5, ingIdxs: [13, 14, 24] },
    { cat: bevCat!, name: "Masala Chai", price: "60", prep: 5, ingIdxs: [14, 24, 17, 16] },
    { cat: bevCat!, name: "Fresh Lime Soda", price: "80", prep: 3, ingIdxs: [26, 24, 23] },
    { cat: bevCat!, name: "Cold Coffee", price: "140", prep: 5, ingIdxs: [14, 24] },
    { cat: bevCat!, name: "Jaljeera", price: "70", prep: 3, ingIdxs: [28, 26, 23, 16] },
  ];

  const menuItemIds: string[] = [];

  for (const item of items) {
    const id = randomUUID();
    await db.insert(menuItems).values({
      id,
      categoryId: item.cat,
      name: item.name,
      price: item.price,
      preparationTime: item.prep,
      isAvailable: Math.random() > 0.1,
    });

    // Insert M2M ingredient links
    for (const idx of item.ingIdxs) {
      const ingId = ingredientIds[idx];
      if (!ingId) continue;
      const qty = (0.05 + Math.random() * 0.45).toFixed(3);
      await db.insert(menuItemIngredients).values({
        menuItemId: id,
        ingredientId: ingId,
        quantity: qty,
      });
    }

    menuItemIds.push(id);
  }

  console.log(`  ✓ ${menuItemIds.length} menu items`);
  return menuItemIds;
}

// ── 8. Orders ─────────────────────────────────────────────────────────────────

async function seedOrders(customerIds: string[], menuItemIds: string[], userIds: string[]) {
  console.log("🛒 Seeding orders…");

  const statuses = [
    "delivered",
    "delivered",
    "delivered",
    "cancelled",
    "preparing",
    "ready",
  ] as const;
  const orderTypes = ["dine_in", "dine_in", "takeaway", "delivery"] as const;
  const paymentMethods = ["cash", "cash", "card", "upi", "online"] as const;

  for (let i = 0; i < 100; i++) {
    const orderId = randomUUID();
    const status = pick(statuses);
    const orderType = pick(orderTypes);
    const daysAgo = randInt(0, 45);
    const createdAt = subDays(new Date(), daysAgo);

    // 2–5 items per order
    const numItems = randInt(2, 5);
    const chosenItems = Array.from({ length: numItems }, () => ({
      menuItemId: pick(menuItemIds),
      quantity: randInt(1, 3),
    }));

    let totalAmount = 0;
    const orderItemsData: Array<{
      id: string;
      orderId: string;
      menuItemId: string;
      quantity: number;
      unitPrice: string;
      subtotal: string;
    }> = [];

    for (const ci of chosenItems) {
      const mi = await db.query.menuItems.findFirst({
        where: (m) => sql`${m.id} = ${ci.menuItemId}`,
      });
      if (!mi) continue;
      const unitPrice = parseFloat(mi.price);
      const subtotal = unitPrice * ci.quantity;
      totalAmount += subtotal;
      orderItemsData.push({
        id: randomUUID(),
        orderId,
        menuItemId: ci.menuItemId,
        quantity: ci.quantity,
        unitPrice: unitPrice.toFixed(2),
        subtotal: subtotal.toFixed(2),
      });
    }

    if (orderItemsData.length === 0) continue;

    await db.insert(orders).values({
      id: orderId,
      customerId: pick(customerIds),
      assignedUserId: pick(userIds),
      status,
      orderType,
      totalAmount: totalAmount.toFixed(2),
      deliveryAddress:
        orderType === "delivery"
          ? `${randInt(1, 999)} ${pick(["MG Road", "Indiranagar", "Koramangala", "HSR Layout"])}, Bangalore`
          : null,
      createdAt,
    });

    await db.insert(orderItems).values(orderItemsData);

    await db.insert(kitchenTasks).values({
      id: randomUUID(),
      orderId,
      assignedToUserId: pick(userIds),
      status:
        status === "delivered" ? "completed" : status === "cancelled" ? "cancelled" : "queued",
      priority: pick(["low", "normal", "normal", "high"] as const),
      startedAt: new Date(createdAt.getTime() + 5 * 60000),
      completedAt: status === "delivered" ? new Date(createdAt.getTime() + 30 * 60000) : null,
      createdAt,
    });

    await db.insert(payments).values({
      id: randomUUID(),
      orderId,
      method: pick(paymentMethods),
      status:
        status === "delivered" ? "completed" : status === "cancelled" ? "refunded" : "pending",
      amount: totalAmount.toFixed(2),
      paidAt: status === "delivered" ? new Date(createdAt.getTime() + 35 * 60000) : null,
      createdAt,
    });
  }

  console.log("  ✓ 100 orders with items, kitchen tasks, payments");
}

// ── 9. Activity Logs ──────────────────────────────────────────────────────────

async function seedActivityLogs(userIds: string[]) {
  console.log("📋 Seeding activity logs…");

  const actions = ["ORDER_PLACED", "ORDER_STATUS_CHANGED", "RESTOCK", "TASK_COMPLETED"] as const;
  const entities = ["order", "inventory", "kitchen_task"] as const;

  for (let i = 0; i < 50; i++) {
    await db.insert(activityLogs).values({
      id: randomUUID(),
      userId: pick(userIds),
      action: pick(actions),
      entityType: pick(entities),
      entityId: randomUUID(),
      details: { note: "Seeded entry" },
      createdAt: subDays(new Date(), randInt(0, 30)),
    });
  }

  console.log("  ✓ 50 activity log entries");
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  console.log("\n🌱 Starting Cloud Kitchen seed…\n");

  const userIds = await seedUsers();
  const customerIds = await seedCustomers();
  const supplierIds = await seedSuppliers();
  const categoryIds = await seedMenuCategories();
  const ingredientIds = await seedIngredients();
  await seedInventory(ingredientIds, supplierIds);
  const menuItemIds = await seedMenuItems(categoryIds, ingredientIds);
  await seedOrders(customerIds, menuItemIds, userIds);
  await seedActivityLogs(userIds);

  console.log("\n✅ Seed complete!\n");
  process.exit(0);
}

main().catch((e) => {
  console.error("❌ Seed failed:", e);
  process.exit(1);
});
