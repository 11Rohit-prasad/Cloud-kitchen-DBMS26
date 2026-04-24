import { protectedProcedure, adminProcedure, router } from "../index";
import {
  menuCategories,
  menuItems,
  ingredients,
  menuItemIngredients,
} from "@cloud-kitchen/db/schema/kitchen";
import { eq, like, and } from "drizzle-orm";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { randomUUID } from "crypto";

// ── Validation Schemas ────────────────────────────────────────────────────────

const categoryInput = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  sortOrder: z.number().int().default(0),
  isActive: z.boolean().default(true),
});

const menuItemInput = z.object({
  categoryId: z.string().uuid(),
  name: z.string().min(1).max(150),
  description: z.string().optional(),
  price: z.string().regex(/^\d+(\.\d{1,2})?$/, "Invalid price format"),
  preparationTime: z.number().int().min(1).max(180).default(15),
  isAvailable: z.boolean().default(true),
  imageUrl: z.string().url().optional().or(z.literal("")),
  ingredientIds: z
    .array(
      z.object({
        ingredientId: z.string().uuid(),
        quantity: z.string(),
      }),
    )
    .optional(),
});

// ── Category Routers ──────────────────────────────────────────────────────────

export const menuRouter = router({
  // ── Categories ──

  listCategories: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.query.menuCategories.findMany({
      orderBy: (c, { asc }) => [asc(c.sortOrder), asc(c.name)],
      with: { menuItems: true },
    });
  }),

  createCategory: adminProcedure.input(categoryInput).mutation(async ({ ctx, input }) => {
    const id = randomUUID();
    await ctx.db.insert(menuCategories).values({ id, ...input });
    return { id };
  }),

  updateCategory: adminProcedure
    .input(categoryInput.extend({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      await ctx.db.update(menuCategories).set(data).where(eq(menuCategories.id, id));
      return { success: true };
    }),

  deleteCategory: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const items = await ctx.db.query.menuItems.findMany({
        where: eq(menuItems.categoryId, input.id),
      });
      if (items.length > 0) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Cannot delete category with existing menu items",
        });
      }
      await ctx.db.delete(menuCategories).where(eq(menuCategories.id, input.id));
      return { success: true };
    }),

  // ── Menu Items ──

  listItems: protectedProcedure
    .input(
      z
        .object({
          categoryId: z.string().uuid().optional(),
          search: z.string().optional(),
          isAvailable: z.boolean().optional(),
        })
        .optional(),
    )
    .query(async ({ ctx, input }) => {
      const conditions = [];
      if (input?.categoryId) conditions.push(eq(menuItems.categoryId, input.categoryId));
      if (input?.isAvailable !== undefined)
        conditions.push(eq(menuItems.isAvailable, input.isAvailable));
      if (input?.search) conditions.push(like(menuItems.name, `%${input.search}%`));

      return ctx.db.query.menuItems.findMany({
        where: conditions.length > 0 ? and(...conditions) : undefined,
        with: {
          category: true,
          ingredients: { with: { ingredient: true } },
        },
        orderBy: (m, { asc }) => [asc(m.name)],
      });
    }),

  getItem: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const item = await ctx.db.query.menuItems.findFirst({
        where: eq(menuItems.id, input.id),
        with: {
          category: true,
          ingredients: { with: { ingredient: true } },
        },
      });
      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Menu item not found" });
      return item;
    }),

  createItem: adminProcedure.input(menuItemInput).mutation(async ({ ctx, input }) => {
    const { ingredientIds, ...itemData } = input;
    const id = randomUUID();

    await ctx.db.transaction(async (tx) => {
      await tx.insert(menuItems).values({ id, ...itemData });

      if (ingredientIds?.length) {
        await tx.insert(menuItemIngredients).values(
          ingredientIds.map((i) => ({
            menuItemId: id,
            ingredientId: i.ingredientId,
            quantity: i.quantity,
          })),
        );
      }
    });

    return { id };
  }),

  updateItem: adminProcedure
    .input(menuItemInput.extend({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const { id, ingredientIds, ...itemData } = input;

      await ctx.db.transaction(async (tx) => {
        await tx.update(menuItems).set(itemData).where(eq(menuItems.id, id));

        if (ingredientIds !== undefined) {
          await tx.delete(menuItemIngredients).where(eq(menuItemIngredients.menuItemId, id));
          if (ingredientIds.length > 0) {
            await tx.insert(menuItemIngredients).values(
              ingredientIds.map((i) => ({
                menuItemId: id,
                ingredientId: i.ingredientId,
                quantity: i.quantity,
              })),
            );
          }
        }
      });

      return { success: true };
    }),

  deleteItem: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.delete(menuItems).where(eq(menuItems.id, input.id));
      return { success: true };
    }),

  toggleAvailability: adminProcedure
    .input(z.object({ id: z.string().uuid(), isAvailable: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .update(menuItems)
        .set({ isAvailable: input.isAvailable })
        .where(eq(menuItems.id, input.id));
      return { success: true };
    }),

  // ── Ingredients ──

  listIngredients: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.query.ingredients.findMany({
      with: { inventory: true },
      orderBy: (i, { asc }) => [asc(i.name)],
    });
  }),

  createIngredient: adminProcedure
    .input(
      z.object({
        name: z.string().min(1).max(100),
        unit: z.string().min(1).max(20),
        costPerUnit: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const id = randomUUID();
      await ctx.db.insert(ingredients).values({ id, ...input });
      return { id };
    }),

  updateIngredient: adminProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        name: z.string().min(1).max(100),
        unit: z.string().min(1).max(20),
        costPerUnit: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      await ctx.db.update(ingredients).set(data).where(eq(ingredients.id, id));
      return { success: true };
    }),
});
