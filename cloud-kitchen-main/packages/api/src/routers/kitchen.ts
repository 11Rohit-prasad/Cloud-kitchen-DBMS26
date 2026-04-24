import { kitchenProcedure, protectedProcedure, router } from "../index";
import { kitchenTasks } from "@cloud-kitchen/db/schema/operations";
import { orders } from "@cloud-kitchen/db/schema/orders";
import { activityLogs } from "@cloud-kitchen/db/schema/logs";
import { eq, and, inArray } from "drizzle-orm";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { randomUUID } from "crypto";

export const kitchenRouter = router({
  // List all kitchen tasks with order details
  listTasks: protectedProcedure
    .input(
      z
        .object({
          status: z.enum(["queued", "in_progress", "completed", "cancelled"]).optional(),
          assignedToUserId: z.string().uuid().optional(),
        })
        .optional(),
    )
    .query(async ({ ctx, input }) => {
      const conditions = [];
      if (input?.status) conditions.push(eq(kitchenTasks.status, input.status));
      if (input?.assignedToUserId)
        conditions.push(eq(kitchenTasks.assignedToUserId, input.assignedToUserId));

      return ctx.db.query.kitchenTasks.findMany({
        where: conditions.length ? and(...conditions) : undefined,
        with: {
          order: {
            with: {
              customer: true,
              items: { with: { menuItem: true } },
            },
          },
          assignedTo: true,
        },
        orderBy: (t, { asc, desc }) => [desc(t.priority), asc(t.createdAt)],
      });
    }),

  // Accept / start a kitchen task
  startTask: kitchenProcedure
    .input(z.object({ taskId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const task = await ctx.db.query.kitchenTasks.findFirst({
        where: eq(kitchenTasks.id, input.taskId),
      });
      if (!task) throw new TRPCError({ code: "NOT_FOUND", message: "Task not found" });
      if (task.status !== "queued") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Task is not in queued state" });
      }

      await ctx.db.transaction(async (tx) => {
        await tx
          .update(kitchenTasks)
          .set({
            status: "in_progress",
            assignedToUserId: ctx.session!.user.id,
            startedAt: new Date(),
          })
          .where(eq(kitchenTasks.id, input.taskId));

        // Update order status to preparing
        await tx.update(orders).set({ status: "preparing" }).where(eq(orders.id, task.orderId));
      });

      return { success: true };
    }),

  // Complete a kitchen task
  completeTask: kitchenProcedure
    .input(z.object({ taskId: z.string().uuid(), notes: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const task = await ctx.db.query.kitchenTasks.findFirst({
        where: eq(kitchenTasks.id, input.taskId),
      });
      if (!task) throw new TRPCError({ code: "NOT_FOUND", message: "Task not found" });

      await ctx.db.transaction(async (tx) => {
        await tx
          .update(kitchenTasks)
          .set({
            status: "completed",
            completedAt: new Date(),
            notes: input.notes ?? null,
          })
          .where(eq(kitchenTasks.id, input.taskId));

        // Advance order status to ready
        await tx.update(orders).set({ status: "ready" }).where(eq(orders.id, task.orderId));

        await tx.insert(activityLogs).values({
          id: randomUUID(),
          userId: ctx.session!.user.id,
          action: "TASK_COMPLETED",
          entityType: "kitchen_task",
          entityId: input.taskId,
          details: { orderId: task.orderId },
          ipAddress: ctx.ipAddress,
        });
      });

      return { success: true };
    }),

  // Update task priority
  updatePriority: kitchenProcedure
    .input(
      z.object({
        taskId: z.string().uuid(),
        priority: z.enum(["low", "normal", "high", "urgent"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .update(kitchenTasks)
        .set({ priority: input.priority })
        .where(eq(kitchenTasks.id, input.taskId));
      return { success: true };
    }),

  // Get queue summary counts
  queueSummary: protectedProcedure.query(async ({ ctx }) => {
    const tasks = await ctx.db.query.kitchenTasks.findMany({
      where: inArray(kitchenTasks.status, ["queued", "in_progress"]),
    });
    return {
      queued: tasks.filter((t) => t.status === "queued").length,
      inProgress: tasks.filter((t) => t.status === "in_progress").length,
    };
  }),
});
