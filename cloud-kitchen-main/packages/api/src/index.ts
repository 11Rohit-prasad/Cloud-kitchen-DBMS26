import { initTRPC, TRPCError } from "@trpc/server";

import type { Context } from "./context";
import type { UserRole } from "@cloud-kitchen/auth";

export const t = initTRPC.context<Context>().create();

export const router = t.router;
export const middleware = t.middleware;

export const publicProcedure = t.procedure;

/** Requires any authenticated session */
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.session) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Authentication required" });
  }
  return next({ ctx: { ...ctx, session: ctx.session } });
});

/** Factory: create a procedure restricted to specific roles */
export function roleProcedure(...allowedRoles: UserRole[]) {
  return protectedProcedure.use(({ ctx, next }) => {
    const role = ctx.userRole as UserRole | null;
    if (!role || !allowedRoles.includes(role)) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: `Access denied. Required roles: ${allowedRoles.join(", ")}`,
      });
    }
    return next({ ctx });
  });
}

export const adminProcedure = roleProcedure("admin");
export const kitchenProcedure = roleProcedure("admin", "kitchen_staff");
export const inventoryProcedure = roleProcedure("admin", "inventory_manager");
export const deliveryProcedure = roleProcedure("admin", "delivery_staff");
