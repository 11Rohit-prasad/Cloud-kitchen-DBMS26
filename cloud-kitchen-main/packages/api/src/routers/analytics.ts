import { protectedProcedure, router } from "../index";
import { orders, orderItems, payments, customers } from "@cloud-kitchen/db/schema/orders";
import { menuItems } from "@cloud-kitchen/db/schema/kitchen";
import { eq, and, gte, lte, desc, sql, count, sum } from "drizzle-orm";
import { z } from "zod";

export const analyticsRouter = router({
  // ── Dashboard Summary ──

  dashboardSummary: protectedProcedure.query(async ({ ctx }) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Today's orders
    const todayOrders = await ctx.db.query.orders.findMany({
      where: and(gte(orders.createdAt, today), lte(orders.createdAt, tomorrow)),
    });

    // Today's revenue (completed payments)
    const revenueResult = await ctx.db
      .select({ total: sum(payments.amount) })
      .from(payments)
      .innerJoin(orders, eq(orders.id, payments.orderId))
      .where(
        and(
          eq(payments.status, "completed"),
          gte(orders.createdAt, today),
          lte(orders.createdAt, tomorrow),
        ),
      );

    const todayRevenue = parseFloat(revenueResult[0]?.total ?? "0");

    // Pending orders count
    const pendingCount = todayOrders.filter((o) =>
      ["pending", "confirmed", "preparing"].includes(o.status),
    ).length;

    // Total customers
    const customerCount = await ctx.db.select({ count: count() }).from(customers);

    return {
      totalOrdersToday: todayOrders.length,
      revenueToday: todayRevenue,
      pendingOrders: pendingCount,
      totalCustomers: customerCount[0]?.count ?? 0,
    };
  }),

  // ── Top Selling Items ──

  topSellingItems: protectedProcedure
    .input(z.object({ limit: z.number().int().min(1).max(20).default(5) }).optional())
    .query(async ({ ctx, input }) => {
      const results = await ctx.db
        .select({
          menuItemId: orderItems.menuItemId,
          name: menuItems.name,
          totalQuantity: sql<number>`SUM(${orderItems.quantity})`,
          totalRevenue: sql<string>`SUM(${orderItems.subtotal})`,
        })
        .from(orderItems)
        .innerJoin(menuItems, eq(menuItems.id, orderItems.menuItemId))
        .innerJoin(orders, eq(orders.id, orderItems.orderId))
        .where(eq(orders.status, "delivered"))
        .groupBy(orderItems.menuItemId, menuItems.name)
        .orderBy(desc(sql`SUM(${orderItems.quantity})`))
        .limit(input?.limit ?? 5);

      return results;
    }),

  // ── Revenue Over Time ──

  revenueByDay: protectedProcedure
    .input(
      z
        .object({
          days: z.number().int().min(7).max(90).default(30),
        })
        .optional(),
    )
    .query(async ({ ctx, input }) => {
      const daysBack = input?.days ?? 30;
      const from = new Date();
      from.setDate(from.getDate() - daysBack);
      from.setHours(0, 0, 0, 0);

      const results = await ctx.db
        .select({
          date: sql<string>`DATE(${orders.createdAt})`,
          revenue: sql<string>`COALESCE(SUM(${payments.amount}), 0)`,
          orderCount: sql<number>`COUNT(DISTINCT ${orders.id})`,
        })
        .from(orders)
        .leftJoin(payments, and(eq(payments.orderId, orders.id), eq(payments.status, "completed")))
        .where(gte(orders.createdAt, from))
        .groupBy(sql`DATE(${orders.createdAt})`)
        .orderBy(sql`DATE(${orders.createdAt})`);

      return results;
    }),

  // ── Order Status Distribution ──

  orderStatusDistribution: protectedProcedure.query(async ({ ctx }) => {
    const results = await ctx.db
      .select({
        status: orders.status,
        count: sql<number>`COUNT(*)`,
      })
      .from(orders)
      .groupBy(orders.status);

    return results;
  }),

  // ── Low Stock Alert ──

  lowStockItems: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.query.inventory.findMany({
      where: sql`CAST(current_stock AS DECIMAL(10,3)) <= CAST(minimum_stock AS DECIMAL(10,3))`,
      with: { ingredient: true, supplier: true },
    });
  }),

  // ── Recent Activity ──

  recentActivity: protectedProcedure
    .input(z.object({ limit: z.number().int().min(1).max(50).default(10) }).optional())
    .query(async ({ ctx, input }) => {
      return ctx.db.query.activityLogs.findMany({
        with: { user: true },
        orderBy: (l, { desc }) => [desc(l.createdAt)],
        limit: input?.limit ?? 10,
      });
    }),

  // ── Orders by Type ──

  ordersByType: protectedProcedure.query(async ({ ctx }) => {
    const results = await ctx.db
      .select({
        orderType: orders.orderType,
        count: sql<number>`COUNT(*)`,
        revenue: sql<string>`COALESCE(SUM(${orders.totalAmount}), 0)`,
      })
      .from(orders)
      .groupBy(orders.orderType);

    return results;
  }),
});
