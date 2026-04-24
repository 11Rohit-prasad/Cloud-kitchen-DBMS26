import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import Sidebar from "@/components/sidebar";

type UserRole = "admin" | "kitchen_staff" | "inventory_manager" | "delivery_staff";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await authClient.getSession({
    fetchOptions: { headers: await headers(), throw: true },
  });

  if (!session?.user) {
    redirect("/login");
  }

  const role = ((session.user as { role?: string }).role ?? "kitchen_staff") as UserRole;

  return (
    <div className="bg-background flex h-screen overflow-hidden">
      <div className="hidden md:flex md:shrink-0">
        <Sidebar role={role} />
      </div>
      <div className="flex flex-1 flex-col overflow-hidden">{children}</div>
    </div>
  );
}
