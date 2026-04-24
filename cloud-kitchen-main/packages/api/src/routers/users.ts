import { randomUUID } from "crypto";
import { TRPCError } from "@trpc/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";

import { auth } from "@cloud-kitchen/auth";
import { user } from "@cloud-kitchen/db/schema/auth";
import { activityLogs } from "@cloud-kitchen/db/schema/logs";

import { adminProcedure, router } from "../index";

const ROLES = ["admin", "kitchen_staff", "inventory_manager", "delivery_staff"] as const;

export const usersRouter = router({
  // ── List all staff ──

  list: adminProcedure.query(async ({ ctx }) => {
    return ctx.db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        banned: user.banned,
        banReason: user.banReason,
        createdAt: user.createdAt,
      })
      .from(user)
      .orderBy(desc(user.createdAt));
  }),

  // ── Create a new staff member ──

  create: adminProcedure
    .input(
      z.object({
        name: z.string().min(1).max(150),
        email: z.string().email(),
        password: z.string().min(8, "Password must be at least 8 characters"),
        role: z.enum(ROLES),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      // Pre-check email uniqueness for a clear error message
      const existing = await ctx.db.query.user.findFirst({
        where: eq(user.email, input.email),
      });
      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: `A user with email "${input.email}" already exists`,
        });
      }

      let newUserId: string;

      try {
        // Better Auth handles password hashing, user row, and account row
        const res = await auth.api.signUpEmail({
          body: { name: input.name, email: input.email, password: input.password },
        });
        if (!res.user) throw new Error("signUpEmail returned no user");
        newUserId = res.user.id;
      } catch (err) {
        if (err instanceof TRPCError) throw err;
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to create account. The email may already be in use.",
        });
      }

      // signUpEmail defaults to "kitchen_staff" — update to the requested role
      await ctx.db.update(user).set({ role: input.role }).where(eq(user.id, newUserId));

      await ctx.db.insert(activityLogs).values({
        id: randomUUID(),
        userId: ctx.session!.user.id,
        action: "USER_CREATED",
        entityType: "user",
        entityId: newUserId,
        details: { name: input.name, email: input.email, role: input.role },
        ipAddress: ctx.ipAddress,
      });

      return { id: newUserId };
    }),

  // ── Update a staff member's role ──

  updateRole: adminProcedure
    .input(
      z.object({
        userId: z.string(),
        role: z.enum(ROLES),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (input.userId === ctx.session!.user.id) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "You cannot change your own role",
        });
      }

      const target = await ctx.db.query.user.findFirst({
        where: eq(user.id, input.userId),
      });
      if (!target) {
        throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });
      }

      await ctx.db.update(user).set({ role: input.role }).where(eq(user.id, input.userId));

      await ctx.db.insert(activityLogs).values({
        id: randomUUID(),
        userId: ctx.session!.user.id,
        action: "USER_ROLE_CHANGED",
        entityType: "user",
        entityId: input.userId,
        details: { previousRole: target.role, newRole: input.role },
        ipAddress: ctx.ipAddress,
      });

      return { success: true };
    }),

  // ── Ban or unban a staff member ──

  toggleBan: adminProcedure
    .input(
      z.object({
        userId: z.string(),
        banned: z.boolean(),
        banReason: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (input.userId === ctx.session!.user.id) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "You cannot ban yourself",
        });
      }

      const target = await ctx.db.query.user.findFirst({
        where: eq(user.id, input.userId),
      });
      if (!target) {
        throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });
      }

      await ctx.db
        .update(user)
        .set({
          banned: input.banned,
          banReason: input.banned ? (input.banReason ?? null) : null,
        })
        .where(eq(user.id, input.userId));

      await ctx.db.insert(activityLogs).values({
        id: randomUUID(),
        userId: ctx.session!.user.id,
        action: input.banned ? "USER_BANNED" : "USER_UNBANNED",
        entityType: "user",
        entityId: input.userId,
        details: { targetName: target.name, reason: input.banReason ?? null },
        ipAddress: ctx.ipAddress,
      });

      return { success: true };
    }),
});
