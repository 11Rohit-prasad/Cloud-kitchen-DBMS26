import { createDb } from "@cloud-kitchen/db";
import * as schema from "@cloud-kitchen/db/schema/auth";
import { env } from "@cloud-kitchen/env/server";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins";

export type UserRole = "admin" | "kitchen_staff" | "inventory_manager" | "delivery_staff";

export function createAuth() {
  const db = createDb();

  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "mysql",
      schema: schema,
    }),
    trustedOrigins: [env.CORS_ORIGIN],
    emailAndPassword: {
      enabled: true,
    },
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    advanced: {
      defaultCookieAttributes: {
        // In local HTTP dev, secure:true + sameSite:"none" causes browsers to silently
        // drop every cookie. Use lax/false for development, strict settings for production.
        sameSite: env.NODE_ENV === "production" ? "none" : "lax",
        secure: env.NODE_ENV === "production",
        httpOnly: true,
      },
    },
    user: {
      additionalFields: {
        role: {
          type: "string",
          required: false,
          defaultValue: "kitchen_staff",
          input: false,
        },
      },
    },
    plugins: [
      admin({
        defaultRole: "kitchen_staff",
        adminRoles: ["admin"],
      }),
    ],
  });
}

export const auth = createAuth();
export type Auth = typeof auth;
