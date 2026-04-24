import { protectedProcedure, publicProcedure, router } from "../index";

import { menuRouter } from "./menu";
import { inventoryRouter } from "./inventory";
import { ordersRouter } from "./orders";
import { kitchenRouter } from "./kitchen";
import { deliveryRouter } from "./delivery";
import { analyticsRouter } from "./analytics";
import { usersRouter } from "./users";

export const appRouter = router({
  healthCheck: publicProcedure.query(() => "OK"),

  privateData: protectedProcedure.query(({ ctx }) => ({
    message: "This is private",
    user: ctx.session!.user,
  })),

  menu: menuRouter,
  inventory: inventoryRouter,
  orders: ordersRouter,
  kitchen: kitchenRouter,
  delivery: deliveryRouter,
  analytics: analyticsRouter,
  users: usersRouter,
});

export type AppRouter = typeof appRouter;
