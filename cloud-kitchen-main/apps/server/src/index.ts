import { createContext } from "@cloud-kitchen/api/context";
import { appRouter } from "@cloud-kitchen/api/routers/index";
import { auth } from "@cloud-kitchen/auth";
import { env } from "@cloud-kitchen/env/server";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { toNodeHandler } from "better-auth/node";
import cors from "cors";
import express from "express";

const app = express();

app.use(express.json());

app.use(
  cors({
    origin: env.CORS_ORIGIN,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Cookie"],
    credentials: true,
  }),
);

app.all("/api/auth{/*path}", toNodeHandler(auth));

app.use(
  "/trpc",
  createExpressMiddleware({
    router: appRouter,
    createContext,
  }),
);

app.get("/", (_req, res) => {
  res.status(200).send("OK");
});

const port = env.PORT ?? 4000;
app.listen(port, () => {
  console.log(`🚀 Server running on http://localhost:${port}`);
});
