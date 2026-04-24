import { inventoryProcedure, protectedProcedure, router } from "../index";
import { inventory, suppliers } from "@cloud-kitchen/db/schema/kitchen";
import { activityLogs } from "@cloud-kitchen/db/schema/logs";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { randomUUID } from "crypto";

export const inventoryRouter = router({
  // ── Inventory ──

  list: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.query.inventory.findMany({
      with: {
        ingredient: true,
        supplier: true,
      },
      orderBy: (inv, { asc }) => [asc(inv.updatedAt)],
    });
  }),

  getLowStock: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.query.inventory.findMany({
      where: sql`CAST(current_stock AS DECIMAL(10,3)) <= CAST(minimum_stock AS DECIMAL(10,3))`,
      with: {
        ingredient: true,
        supplier: true,
      },
    });
  }),

  adjustStock: inventoryProcedure
    .input(
      z.object({
        inventoryId: z.string().uuid(),
        quantity: z.number(), // positive = restock, negative = consume
        reason: z.string().min(1),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const inv = await ctx.db.query.inventory.findFirst({
        where: eq(inventory.id, input.inventoryId),
        with: { ingredient: true },
      });

      if (!inv) throw new TRPCError({ code: "NOT_FOUND", message: "Inventory record not found" });

      const newStock = parseFloat(inv.currentStock) + input.quantity;
      if (newStock < 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Insufficient stock. Current: ${inv.currentStock} ${inv.ingredient.unit}`,
        });
      }

      await ctx.db.transaction(async (tx) => {
        await tx
          .update(inventory)
          .set({
            currentStock: newStock.toString(),
            lastRestockedAt: input.quantity > 0 ? new Date() : undefined,
          })
          .where(eq(inventory.id, input.inventoryId));

        await tx.insert(activityLogs).values({
          id: randomUUID(),
          userId: ctx.session!.user.id,
          action: input.quantity > 0 ? "RESTOCK" : "CONSUME",
          entityType: "inventory",
          entityId: input.inventoryId,
          details: {
            ingredientName: inv.ingredient.name,
            previousStock: inv.currentStock,
            adjustment: input.quantity,
            newStock: newStock.toFixed(3),
            reason: input.reason,
          },
          ipAddress: ctx.ipAddress,
        });
      });

      return { success: true, newStock: newStock.toFixed(3) };
    }),

  updateThreshold: inventoryProcedure
    .input(
      z.object({
        inventoryId: z.string().uuid(),
        minimumStock: z.number().min(0),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .update(inventory)
        .set({ minimumStock: input.minimumStock.toString() })
        .where(eq(inventory.id, input.inventoryId));
      return { success: true };
    }),

  createInventoryRecord: inventoryProcedure
    .input(
      z.object({
        ingredientId: z.string().uuid(),
        supplierId: z.string().uuid().optional(),
        currentStock: z.number().min(0),
        minimumStock: z.number().min(0).default(10),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const id = randomUUID();
      await ctx.db.insert(inventory).values({
        id,
        ingredientId: input.ingredientId,
        supplierId: input.supplierId ?? null,
        currentStock: input.currentStock.toString(),
        minimumStock: input.minimumStock.toString(),
      });
      return { id };
    }),

  // ── Suppliers ──

  listSuppliers: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.query.suppliers.findMany({
      where: eq(suppliers.isActive, true),
      orderBy: (s, { asc }) => [asc(s.name)],
    });
  }),

  createSupplier: inventoryProcedure
    .input(
      z.object({
        name: z.string().min(1).max(150),
        contactPerson: z.string().optional(),
        email: z.string().email().optional().or(z.literal("")),
        phone: z.string().optional(),
        address: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const id = randomUUID();
      await ctx.db.insert(suppliers).values({ id, ...input });
      return { id };
    }),

  updateSupplier: inventoryProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        name: z.string().min(1).max(150),
        contactPerson: z.string().optional(),
        email: z.string().email().optional().or(z.literal("")),
        phone: z.string().optional(),
        address: z.string().optional(),
        isActive: z.boolean().default(true),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      await ctx.db.update(suppliers).set(data).where(eq(suppliers.id, id));
      return { success: true };
    }),
});
