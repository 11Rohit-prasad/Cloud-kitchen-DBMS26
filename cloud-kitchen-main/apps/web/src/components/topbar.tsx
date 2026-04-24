"use client";

import { Menu } from "lucide-react";
import { Button } from "@cloud-kitchen/ui/components/button";
import { ModeToggle } from "./mode-toggle";
import UserMenu from "./user-menu";
import { Sheet, SheetContent, SheetTrigger } from "@cloud-kitchen/ui/components/sheet";
import Sidebar from "./sidebar";
import { authClient } from "@/lib/auth-client";

type UserRole = "admin" | "kitchen_staff" | "inventory_manager" | "delivery_staff";

interface TopbarProps {
  title: string;
}

export default function Topbar({ title }: TopbarProps) {
  const { data: session } = authClient.useSession();
  const role = ((session?.user as { role?: string } | undefined)?.role ??
    "kitchen_staff") as UserRole;

  return (
    <header className="border-border bg-background flex h-14 items-center gap-4 border-b px-4">
      {/* Mobile menu */}
      <Sheet>
        <SheetTrigger render={<Button variant="ghost" size="icon-sm" className="md:hidden" />}>
          <Menu className="size-4" />
        </SheetTrigger>
        <SheetContent side="left" className="w-56 p-0">
          <Sidebar role={role} />
        </SheetContent>
      </Sheet>

      <h1 className="text-foreground text-sm font-semibold">{title}</h1>

      <div className="ml-auto flex items-center gap-2">
        <ModeToggle />
        <UserMenu />
      </div>
    </header>
  );
}
