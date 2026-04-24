# Cloud Kitchen Operations Management System

A production-quality, full-stack Cloud Kitchen Operations Management System built as a university DBMS project. Manages menu, inventory, orders, kitchen tasks, delivery, and analytics in a single cohesive platform.

---

## Tech Stack

| Layer    | Technology                          |
| -------- | ----------------------------------- |
| Frontend | Next.js 16 (App Router), TypeScript |
| Backend  | Express.js + tRPC v11               |
| Runtime  | Bun                                 |
| Database | MySQL 8                             |
| ORM      | Drizzle ORM                         |
| Auth     | Better Auth v1 (with Admin plugin)  |
| UI       | Tailwind CSS v4 + shadcn/ui         |
| Charts   | Recharts                            |
| Monorepo | Turborepo                           |

---

## Folder Structure

```
cloud-kitchen/
├── apps/
│   ├── web/                  # Next.js frontend (port 3001)
│   │   └── src/
│   │       ├── app/
│   │       │   ├── (dashboard)/   # Protected dashboard routes
│   │       │   │   ├── layout.tsx
│   │       │   │   ├── dashboard/
│   │       │   │   ├── menu/
│   │       │   │   ├── inventory/
│   │       │   │   ├── orders/
│   │       │   │   ├── kitchen/
│   │       │   │   ├── delivery/
│   │       │   │   ├── analytics/
│   │       │   │   └── reports/
│   │       │   └── login/
│   │       ├── components/        # Sidebar, Topbar, shared components
│   │       └── utils/trpc.ts      # tRPC client setup
│   └── server/               # Express API server (port 3000)
│       └── src/index.ts      # Entry point
│
├── packages/
│   ├── db/                   # Drizzle ORM + schema + seed
│   │   └── src/
│   │       ├── index.ts      # DB connection
│   │       ├── schema/
│   │       │   ├── auth.ts       # User, Session, Account, Verification
│   │       │   ├── kitchen.ts    # MenuCategories, MenuItems, Ingredients, Inventory, Suppliers
│   │       │   ├── orders.ts     # Customers, Orders, OrderItems, Payments
│   │       │   ├── operations.ts # KitchenTasks, DeliveryAssignments
│   │       │   └── logs.ts       # ActivityLogs
│   │       └── seed.ts       # Realistic seed data
│   ├── api/                  # tRPC routers
│   │   └── src/
│   │       ├── index.ts      # tRPC init + role-based procedures
│   │       ├── context.ts    # Request context (session, db, role)
│   │       └── routers/
│   │           ├── menu.ts       # Menu CRUD + ingredients
│   │           ├── inventory.ts  # Stock management + suppliers
│   │           ├── orders.ts     # Order placement (transaction)
│   │           ├── kitchen.ts    # Kitchen queue management
│   │           ├── delivery.ts   # Delivery assignment & tracking
│   │           ├── analytics.ts  # Dashboard metrics + charts
│   │           └── index.ts      # AppRouter assembly
│   ├── auth/                 # Better Auth configuration
│   ├── ui/                   # Shared shadcn/UI components
│   ├── env/                  # Type-safe environment variables
│   └── config/               # Shared TypeScript config
```

---

## Database Schema (ER Diagram Description)

### Tables and Relationships

```
user (Better Auth)
  └─< session (1:N, cascade delete)
  └─< account (1:N, cascade delete)
  └─< orders.assigned_user_id (1:N, set null)
  └─< kitchen_tasks.assigned_to_user_id (1:N, set null)
  └─< delivery_assignments.delivery_user_id (1:N, restrict)
  └─< activity_logs.user_id (1:N, set null)

menu_categories
  └─< menu_items (1:N, restrict delete)

menu_items
  └─< menu_item_ingredients (1:N) ─── many-to-many via ──>  ingredients
  └─< order_items (1:N, restrict)

ingredients
  └── inventory (1:1, restrict)

suppliers
  └─< inventory (1:N, set null)

customers
  └─< orders (1:N, restrict)

orders
  └─< order_items (1:N, cascade delete)
  └── kitchen_tasks (1:1)
  └── delivery_assignments (1:1, cascade delete)
  └── payments (1:1, restrict)

activity_logs (append-only audit trail)
```

### Many-to-Many: `menu_item_ingredients`

Links `menu_items` ↔ `ingredients` with a `quantity` field indicating how much of each ingredient is required per portion.

---

## Roles & Access Control

| Role                | Access                                             |
| ------------------- | -------------------------------------------------- |
| `admin`             | Full access to all operations                      |
| `kitchen_staff`     | View orders, manage kitchen tasks, update statuses |
| `inventory_manager` | Manage inventory, suppliers, adjust stock          |
| `delivery_staff`    | View/update delivery assignments                   |

---

## API Documentation

All APIs are tRPC endpoints mounted at `/trpc`. Authentication uses session cookies.

### `menu.*`

| Procedure            | Type     | Auth          | Description                    |
| -------------------- | -------- | ------------- | ------------------------------ |
| `listCategories`     | query    | authenticated | All menu categories with items |
| `createCategory`     | mutation | admin         | Create a new category          |
| `updateCategory`     | mutation | admin         | Update category details        |
| `deleteCategory`     | mutation | admin         | Delete (blocks if items exist) |
| `listItems`          | query    | authenticated | Filterable menu items list     |
| `getItem`            | query    | authenticated | Single item with ingredients   |
| `createItem`         | mutation | admin         | Create item with ingredients   |
| `updateItem`         | mutation | admin         | Update item + ingredients      |
| `deleteItem`         | mutation | admin         | Delete a menu item             |
| `toggleAvailability` | mutation | admin         | Enable/disable item            |
| `listIngredients`    | query    | authenticated | All ingredients with inventory |
| `createIngredient`   | mutation | admin         | Add a new ingredient           |
| `updateIngredient`   | mutation | admin         | Update ingredient              |

### `inventory.*`

| Procedure               | Type     | Auth              | Description                    |
| ----------------------- | -------- | ----------------- | ------------------------------ |
| `list`                  | query    | authenticated     | All inventory records          |
| `getLowStock`           | query    | authenticated     | Items below minimum threshold  |
| `adjustStock`           | mutation | inventory_manager | Restock or deduct (logged)     |
| `updateThreshold`       | mutation | inventory_manager | Update minimum stock threshold |
| `createInventoryRecord` | mutation | inventory_manager | Create inventory entry         |
| `listSuppliers`         | query    | authenticated     | Active suppliers list          |
| `createSupplier`        | mutation | inventory_manager | Add new supplier               |
| `updateSupplier`        | mutation | inventory_manager | Update supplier details        |

### `orders.*`

| Procedure        | Type     | Auth          | Description                       |
| ---------------- | -------- | ------------- | --------------------------------- |
| `listCustomers`  | query    | authenticated | Search customers                  |
| `createCustomer` | mutation | authenticated | Register a new customer           |
| `placeOrder`     | mutation | authenticated | **Full transaction** (see below)  |
| `list`           | query    | authenticated | Filtered orders list              |
| `getById`        | query    | authenticated | Order detail with items & payment |
| `updateStatus`   | mutation | kitchen_staff | Update order status               |
| `updatePayment`  | mutation | authenticated | Mark payment completed            |

### `kitchen.*`

| Procedure        | Type     | Auth          | Description                 |
| ---------------- | -------- | ------------- | --------------------------- |
| `listTasks`      | query    | authenticated | All kitchen tasks           |
| `startTask`      | mutation | kitchen_staff | Accept task, start cooking  |
| `completeTask`   | mutation | kitchen_staff | Mark task done              |
| `updatePriority` | mutation | kitchen_staff | Change task priority        |
| `queueSummary`   | query    | authenticated | Count of queued/in-progress |

### `delivery.*`

| Procedure      | Type     | Auth           | Description                   |
| -------------- | -------- | -------------- | ----------------------------- |
| `list`         | query    | authenticated  | All delivery assignments      |
| `assign`       | mutation | delivery_staff | Assign delivery to driver     |
| `updateStatus` | mutation | delivery_staff | Update delivery status        |
| `myDeliveries` | query    | authenticated  | Logged-in driver's deliveries |

### `analytics.*`

| Procedure                 | Type  | Auth          | Description                 |
| ------------------------- | ----- | ------------- | --------------------------- |
| `dashboardSummary`        | query | authenticated | KPI totals for today        |
| `topSellingItems`         | query | authenticated | Best-selling menu items     |
| `revenueByDay`            | query | authenticated | Revenue time series         |
| `orderStatusDistribution` | query | authenticated | Pie chart data              |
| `lowStockItems`           | query | authenticated | Inventory alerts            |
| `recentActivity`          | query | authenticated | Latest activity log entries |
| `ordersByType`            | query | authenticated | Breakdown by order type     |

---

## Order Placement Transaction

`orders.placeOrder` runs a **database transaction** that:

1. Validates all menu items exist and are available
2. Checks sufficient stock for all ingredients
3. Creates the `orders` row
4. Inserts all `order_items`
5. Deducts ingredient quantities from `inventory` using SQL arithmetic
6. Creates a `kitchen_tasks` row (status: `queued`)
7. Creates a `payments` row (status: `pending`)
8. Inserts an `activity_logs` entry
9. **Rolls back** all steps if any fails

---

## Getting Started

### Prerequisites

- Bun ≥ 1.3
- MySQL 8 (local or Docker)
- Node.js ≥ 20 (for some tooling)

### Setup

```bash
# 1. Install dependencies
bun install

# 2. Configure environment
# apps/server/.env already has defaults — update DATABASE_URL
# apps/web/.env should have NEXT_PUBLIC_SERVER_URL=http://localhost:3000

# 3. Push schema to database
bun db:push

# 4. Seed realistic data
bun db:seed

# 5. Start development servers
bun dev
```

### Default Credentials (after seeding)

| Email                         | Password     | Role              |
| ----------------------------- | ------------ | ----------------- |
| ravi.admin@cloudkitchen.in    | Password123! | Admin             |
| pooja.kitchen@cloudkitchen.in | Password123! | Kitchen Staff     |
| kiran.inv@cloudkitchen.in     | Password123! | Inventory Manager |
| suresh.del@cloudkitchen.in    | Password123! | Delivery Staff    |

---

## Seed Data Summary

| Entity            | Count |
| ----------------- | ----- |
| Staff Users       | 14    |
| Customers         | 50    |
| Menu Categories   | 6     |
| Menu Items        | 30    |
| Ingredients       | 30    |
| Inventory Records | 30    |
| Suppliers         | 5     |
| Orders            | 100   |
| Order Items       | ~300  |
| Kitchen Tasks     | 100   |
| Payments          | 100   |
| Activity Logs     | 50    |

---

## Frontend Pages

| Route        | Description                                     |
| ------------ | ----------------------------------------------- |
| `/login`     | Sign in / Sign up                               |
| `/dashboard` | KPI cards, revenue chart, top dishes, alerts    |
| `/orders`    | Place and manage orders with full transaction   |
| `/kitchen`   | Real-time kitchen task queue with priority      |
| `/delivery`  | Delivery assignment and status tracking         |
| `/menu`      | CRUD for categories, items, and ingredients     |
| `/inventory` | Stock levels, adjust stock, manage suppliers    |
| `/analytics` | Revenue over time, order type breakdown, trends |
| `/reports`   | Tabular reports with CSV export                 |
