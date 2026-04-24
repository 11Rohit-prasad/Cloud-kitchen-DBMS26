import { NextRequest, NextResponse } from "next/server";

type UserRole = "admin" | "kitchen_staff" | "inventory_manager" | "delivery_staff";

const routeAccess: Record<string, UserRole[]> = {
  "/dashboard": ["admin", "kitchen_staff", "inventory_manager", "delivery_staff"],
  "/orders": ["admin", "kitchen_staff"],
  "/kitchen": ["admin", "kitchen_staff"],
  "/delivery": ["admin", "delivery_staff"],
  "/menu": ["admin", "kitchen_staff"],
  "/inventory": ["admin", "inventory_manager"],
  "/analytics": ["admin"],
  "/reports": ["admin"],
  "/users": ["admin"],
};

const defaultRoute: Record<UserRole, string> = {
  admin: "/dashboard",
  kitchen_staff: "/kitchen",
  inventory_manager: "/inventory",
  delivery_staff: "/delivery",
};

async function getSessionRole(req: NextRequest): Promise<UserRole | null> {
  const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL ?? "http://localhost:4000";
  try {
    const res = await fetch(`${serverUrl}/api/auth/get-session`, {
      headers: { cookie: req.headers.get("cookie") ?? "" },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { user?: { role?: string } } | null;
    return (data?.user?.role ?? null) as UserRole | null;
  } catch {
    // Auth server unreachable — fail open so a server restart doesn't lock everyone out
    return null;
  }
}

export async function middleware(req: NextRequest) {
  const pathname = req.nextUrl.pathname;

  const matchedRoute = Object.keys(routeAccess).find(
    (route) => pathname === route || pathname.startsWith(route + "/"),
  );

  if (!matchedRoute) return NextResponse.next();

  const role = await getSessionRole(req);

  // No session at all → login
  if (!role) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Logged in but not allowed on this route → their home page
  const allowed = routeAccess[matchedRoute] ?? [];
  if (!allowed.includes(role)) {
    return NextResponse.redirect(new URL(defaultRoute[role], req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/orders/:path*",
    "/kitchen/:path*",
    "/delivery/:path*",
    "/menu/:path*",
    "/inventory/:path*",
    "/analytics/:path*",
    "/reports/:path*",
    "/users/:path*",
  ],
};
