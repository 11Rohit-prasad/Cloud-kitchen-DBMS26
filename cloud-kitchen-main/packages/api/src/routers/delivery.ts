import { deliveryProcedure, protectedProcedure, router } from "../index";
import { deliveryAssignments } from "@cloud-kitchen/db/schema/operations";
import { orders } from "@cloud-kitchen/db/schema/orders";
import { activityLogs } from "@cloud-kitchen/db/schema/logs";
import { eq, and, inArray } from "drizzle-orm";

import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { randomUUID } from "crypto";

export const deliveryRouter = router({
  // List all delivery assignments
  list: protectedProcedure
    .input(
      z
        .object({
          status: z.enum(["assigned", "picked_up", "in_transit", "delivered", "failed"]).optional(),
          deliveryUserId: z.string().uuid().optional(),
        })
        .optional(),
    )
    .query(async ({ ctx, input }) => {
      const conditions = [];
      if (input?.status) conditions.push(eq(deliveryAssignments.status, input.status));
      if (input?.deliveryUserId)
        conditions.push(eq(deliveryAssignments.deliveryUserId, input.deliveryUserId));

      return ctx.db.query.deliveryAssignments.findMany({
        where: conditions.length ? and(...conditions) : undefined,
        with: {
          order: {
            with: { customer: true, items: { with: { menuItem: true } }, payment: true },
          },
          deliveryUser: true,
        },
        orderBy: (d, { desc }) => [desc(d.assignedAt)],
      });
    }),

  // Assign delivery
  assign: deliveryProcedure
    .input(
      z.object({
        orderId: z.string().uuid(),
        deliveryUserId: z.string().uuid(),
        deliveryAddress: z.string().min(1),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      // Ensure order is ready for delivery
      const order = await ctx.db.query.orders.findFirst({
        where: eq(orders.id, input.orderId),
      });
      if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Order not found" });
      if (order.status !== "ready") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Order must be in 'ready' state before assigning delivery",
        });
      }

      const id = randomUUID();
      await ctx.db.transaction(async (tx) => {
        await tx.insert(deliveryAssignments).values({
          id,
          orderId: input.orderId,
          deliveryUserId: input.deliveryUserId,
          deliveryAddress: input.deliveryAddress,
          status: "assigned",
        });

        await tx
          .update(orders)
          .set({ status: "out_for_delivery" })
          .where(eq(orders.id, input.orderId));

        await tx.insert(activityLogs).values({
          id: randomUUID(),
          userId: ctx.session!.user.id,
          action: "DELIVERY_ASSIGNED",
          entityType: "delivery_assignment",
          entityId: id,
          details: { orderId: input.orderId, deliveryUserId: input.deliveryUserId },
          ipAddress: ctx.ipAddress,
        });
      });

      return { id };
    }),

  // Update delivery status
  updateStatus: deliveryProcedure
    .input(
      z.object({
        assignmentId: z.string().uuid(),
        status: z.enum(["assigned", "picked_up", "in_transit", "delivered", "failed"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const assignment = await ctx.db.query.deliveryAssignments.findFirst({
        where: eq(deliveryAssignments.id, input.assignmentId),
      });
      if (!assignment)
        throw new TRPCError({ code: "NOT_FOUND", message: "Delivery assignment not found" });

      const now = new Date();
      const timestamps: Record<string, Date | null> = {};
      if (input.status === "picked_up") timestamps.pickedUpAt = now;
      if (input.status === "delivered") timestamps.deliveredAt = now;

      await ctx.db.transaction(async (tx) => {
        await tx
          .update(deliveryAssignments)
          .set({ status: input.status, ...timestamps })
          .where(eq(deliveryAssignments.id, input.assignmentId));

        if (input.status === "delivered") {
          await tx
            .update(orders)
            .set({ status: "delivered" })
            .where(eq(orders.id, assignment.orderId));
        }
      });

      return { success: true };
    }),

  // My active deliveries (for delivery staff)
  myDeliveries: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.query.deliveryAssignments.findMany({
      where: and(
        eq(deliveryAssignments.deliveryUserId, ctx.session!.user.id),
        inArray(deliveryAssignments.status, ["assigned", "picked_up", "in_transit"]),
      ),
      with: {
        order: {
          with: { customer: true, items: { with: { menuItem: true } } },
        },
      },
    });
  }),
});
