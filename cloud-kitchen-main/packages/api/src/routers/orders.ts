import { protectedProcedure, kitchenProcedure, router } from "../index";
import { orders, orderItems, customers, payments } from "@cloud-kitchen/db/schema/orders";
import { kitchenTasks } from "@cloud-kitchen/db/schema/operations";
import { menuItems, inventory } from "@cloud-kitchen/db/schema/kitchen";
import { activityLogs } from "@cloud-kitchen/db/schema/logs";
import { eq, and, gte, lte, sql, inArray } from "drizzle-orm";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { randomUUID } from "crypto";

const orderItemInput = z.object({
  menuItemId: z.string().uuid(),
  quantity: z.number().int().min(1),
  notes: z.string().optional(),
});

export const ordersRouter = router({
  // ── Customers ──

  listCustomers: protectedProcedure
    .input(z.object({ search: z.string().optional() }).optional())
    .query(async ({ ctx, input }) => {
      return ctx.db.query.customers.findMany({
        where: input?.search
          ? sql`name LIKE ${`%${input.search}%`} OR phone LIKE ${`%${input.search}%`}`
          : undefined,
        orderBy: (c, { asc }) => [asc(c.name)],
        limit: 50,
      });
    }),

  createCustomer: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(150),
        email: z.string().email().optional().or(z.literal("")),
        phone: z.string().min(7).max(20),
        address: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const id = randomUUID();
      await ctx.db.insert(customers).values({ id, ...input });
      return { id };
    }),

  // ── Orders ──

  /**
   * Place an order — full transaction:
   * 1. Validate menu items
   * 2. Insert order row
   * 3. Insert order items
   * 4. Deduct ingredient quantities from inventory
   * 5. Create kitchen task
   * 6. Insert payment record
   * Rolls back if any step fails.
   */
  placeOrder: protectedProcedure
    .input(
      z.object({
        customerId: z.string().uuid(),
        orderType: z.enum(["dine_in", "takeaway", "delivery"]),
        items: z.array(orderItemInput).min(1),
        deliveryAddress: z.string().optional(),
        notes: z.string().optional(),
        paymentMethod: z.enum(["cash", "card", "online", "upi"]).default("cash"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { customerId, orderType, items, deliveryAddress, notes, paymentMethod } = input;

      if (orderType === "delivery" && !deliveryAddress) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Delivery address is required for delivery orders",
        });
      }

      // Fetch all menu items at once to validate and get prices
      const menuItemIds = [...new Set(items.map((i) => i.menuItemId))];
      const fetchedItems = await ctx.db.query.menuItems.findMany({
        where: inArray(menuItems.id, menuItemIds),
        with: {
          ingredients: {
            with: { ingredient: { with: { inventory: true } } },
          },
        },
      });

      const menuItemMap = new Map(fetchedItems.map((m) => [m.id, m]));

      // Validate all requested items exist and are available
      for (const item of items) {
        const menuItem = menuItemMap.get(item.menuItemId);
        if (!menuItem) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: `Menu item ${item.menuItemId} not found`,
          });
        }
        if (!menuItem.isAvailable) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `"${menuItem.name}" is currently unavailable`,
          });
        }
      }

      // Calculate ingredient consumption totals
      const ingredientConsumption = new Map<string, { inventoryId: string; totalNeeded: number }>();

      for (const item of items) {
        const menuItem = menuItemMap.get(item.menuItemId)!;
        for (const mii of menuItem.ingredients) {
          const inv = mii.ingredient.inventory;
          if (!inv) continue;

          const key = inv.id;
          const needed = parseFloat(mii.quantity) * item.quantity;
          const existing = ingredientConsumption.get(key);
          ingredientConsumption.set(key, {
            inventoryId: key,
            totalNeeded: (existing?.totalNeeded ?? 0) + needed,
          });
        }
      }

      // Validate stock before entering transaction
      for (const [, { inventoryId, totalNeeded }] of ingredientConsumption) {
        const inv = await ctx.db.query.inventory.findFirst({
          where: eq(inventory.id, inventoryId),
          with: { ingredient: true },
        });
        if (!inv) continue;
        if (parseFloat(inv.currentStock) < totalNeeded) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Insufficient stock for "${inv.ingredient.name}". Available: ${inv.currentStock} ${inv.ingredient.unit}`,
          });
        }
      }

      // Calculate total
      let totalAmount = 0;
      const orderItemsData = items.map((item) => {
        const menuItem = menuItemMap.get(item.menuItemId)!;
        const unitPrice = parseFloat(menuItem.price);
        const subtotal = unitPrice * item.quantity;
        totalAmount += subtotal;
        return {
          id: randomUUID(),
          menuItemId: item.menuItemId,
          quantity: item.quantity,
          unitPrice: unitPrice.toFixed(2),
          subtotal: subtotal.toFixed(2),
          notes: item.notes ?? null,
        };
      });

      const orderId = randomUUID();
      const paymentId = randomUUID();
      const kitchenTaskId = randomUUID();

      await ctx.db.transaction(async (tx) => {
        // 1. Create order
        await tx.insert(orders).values({
          id: orderId,
          customerId,
          assignedUserId: ctx.session!.user.id,
          status: "confirmed",
          orderType,
          totalAmount: totalAmount.toFixed(2),
          deliveryAddress: deliveryAddress ?? null,
          notes: notes ?? null,
        });

        // 2. Insert order items
        await tx.insert(orderItems).values(orderItemsData.map((oi) => ({ ...oi, orderId })));

        // 3. Deduct inventory
        for (const [, { inventoryId, totalNeeded }] of ingredientConsumption) {
          await tx
            .update(inventory)
            .set({
              currentStock: sql`CAST(current_stock AS DECIMAL(10,3)) - ${totalNeeded.toFixed(3)}`,
            })
            .where(eq(inventory.id, inventoryId));
        }

        // 4. Create kitchen task
        await tx.insert(kitchenTasks).values({
          id: kitchenTaskId,
          orderId,
          status: "queued",
          priority: orderType === "delivery" ? "high" : "normal",
        });

        // 5. Create payment record
        await tx.insert(payments).values({
          id: paymentId,
          orderId,
          method: paymentMethod,
          status: "pending",
          amount: totalAmount.toFixed(2),
        });

        // 6. Log activity
        await tx.insert(activityLogs).values({
          id: randomUUID(),
          userId: ctx.session!.user.id,
          action: "ORDER_PLACED",
          entityType: "order",
          entityId: orderId,
          details: {
            customerId,
            orderType,
            itemCount: items.length,
            totalAmount: totalAmount.toFixed(2),
          },
          ipAddress: ctx.ipAddress,
        });
      });

      return { orderId, paymentId, kitchenTaskId, totalAmount: totalAmount.toFixed(2) };
    }),

  list: protectedProcedure
    .input(
      z
        .object({
          status: z
            .enum([
              "pending",
              "confirmed",
              "preparing",
              "ready",
              "out_for_delivery",
              "delivered",
              "cancelled",
            ])
            .optional(),
          dateFrom: z.string().optional(),
          dateTo: z.string().optional(),
          search: z.string().optional(),
          limit: z.number().int().min(1).max(100).default(50),
          offset: z.number().int().min(0).default(0),
        })
        .optional(),
    )
    .query(async ({ ctx, input }) => {
      const conditions = [];
      if (input?.status) conditions.push(eq(orders.status, input.status));
      if (input?.dateFrom) conditions.push(gte(orders.createdAt, new Date(input.dateFrom)));
      if (input?.dateTo) conditions.push(lte(orders.createdAt, new Date(input.dateTo)));

      return ctx.db.query.orders.findMany({
        where: conditions.length > 0 ? and(...conditions) : undefined,
        with: {
          customer: true,
          items: { with: { menuItem: true } },
          payment: true,
        },
        orderBy: (o, { desc }) => [desc(o.createdAt)],
        limit: input?.limit ?? 50,
        offset: input?.offset ?? 0,
      });
    }),

  getById: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const order = await ctx.db.query.orders.findFirst({
        where: eq(orders.id, input.id),
        with: {
          customer: true,
          items: { with: { menuItem: { with: { category: true } } } },
          payment: true,
          assignedUser: true,
        },
      });
      if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Order not found" });
      return order;
    }),

  updateStatus: kitchenProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        status: z.enum([
          "pending",
          "confirmed",
          "preparing",
          "ready",
          "out_for_delivery",
          "delivered",
          "cancelled",
        ]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await ctx.db.transaction(async (tx) => {
        await tx.update(orders).set({ status: input.status }).where(eq(orders.id, input.id));

        await tx.insert(activityLogs).values({
          id: randomUUID(),
          userId: ctx.session!.user.id,
          action: "ORDER_STATUS_CHANGED",
          entityType: "order",
          entityId: input.id,
          details: { newStatus: input.status },
          ipAddress: ctx.ipAddress,
        });
      });
      return { success: true };
    }),

  updatePayment: protectedProcedure
    .input(
      z.object({
        orderId: z.string().uuid(),
        status: z.enum(["pending", "completed", "failed", "refunded"]),
        transactionId: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .update(payments)
        .set({
          status: input.status,
          transactionId: input.transactionId,
          paidAt: input.status === "completed" ? new Date() : undefined,
        })
        .where(eq(payments.orderId, input.orderId));
      return { success: true };
    }),
});
