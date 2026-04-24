import { auth } from "@cloud-kitchen/auth";
import type { UserRole } from "@cloud-kitchen/auth";
import { db } from "@cloud-kitchen/db";
import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { fromNodeHeaders } from "better-auth/node";

export async function createContext(opts: CreateExpressContextOptions) {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(opts.req.headers),
  });

  return {
    db,
    session,
    userRole: (session?.user as { role?: UserRole } | undefined)?.role ?? null,
    ipAddress: opts.req.ip ?? opts.req.socket.remoteAddress ?? null,
  };
}

export type Context = Awaited<ReturnType<typeof createContext>>;
