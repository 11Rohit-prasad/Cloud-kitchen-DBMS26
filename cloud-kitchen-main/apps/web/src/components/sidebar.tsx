"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  UtensilsCrossed,
  Package,
  ShoppingCart,
  ChefHat,
  Truck,
  BarChart3,
  FileText,
  ChevronRight,
  Flame,
  Users,
} from "lucide-react";
import { cn } from "@cloud-kitchen/ui/lib/utils";

type UserRole = "admin" | "kitchen_staff" | "inventory_manager" | "delivery_staff";

const navItems = [
  {
    group: "Overview",
    items: [
      {
        href: "/dashboard" as const,
        label: "Dashboard",
        icon: LayoutDashboard,
        roles: ["admin", "kitchen_staff", "inventory_manager", "delivery_staff"] as UserRole[],
      },
    ],
  },
  {
    group: "Operations",
    items: [
      {
        href: "/orders" as const,
        label: "Orders",
        icon: ShoppingCart,
        roles: ["admin", "kitchen_staff"] as UserRole[],
      },
      {
        href: "/kitchen" as const,
        label: "Kitchen Queue",
        icon: ChefHat,
        roles: ["admin", "kitchen_staff"] as UserRole[],
      },
      {
        href: "/delivery" as const,
        label: "Delivery",
        icon: Truck,
        roles: ["admin", "delivery_staff"] as UserRole[],
      },
    ],
  },
  {
    group: "Management",
    items: [
      {
        href: "/menu" as const,
        label: "Menu",
        icon: UtensilsCrossed,
        roles: ["admin", "kitchen_staff"] as UserRole[],
      },
      {
        href: "/inventory" as const,
        label: "Inventory",
        icon: Package,
        roles: ["admin", "inventory_manager"] as UserRole[],
      },
    ],
  },
  {
    group: "Reports",
    items: [
      {
        href: "/analytics" as const,
        label: "Analytics",
        icon: BarChart3,
        roles: ["admin"] as UserRole[],
      },
      {
        href: "/reports" as const,
        label: "Reports",
        icon: FileText,
        roles: ["admin"] as UserRole[],
      },
    ],
  },
  {
    group: "Admin",
    items: [
      {
        href: "/users" as const,
        label: "Staff",
        icon: Users,
        roles: ["admin"] as UserRole[],
      },
    ],
  },
];

interface SidebarProps {
  role: UserRole;
}

export default function Sidebar({ role }: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside className="border-border bg-sidebar flex h-full w-56 flex-col border-r">
      {/* Logo */}
      <div className="border-border flex h-14 items-center gap-2.5 border-b px-4">
        <div className="bg-primary flex size-7 items-center justify-center rounded-none">
          <Flame className="text-primary-foreground size-4" />
        </div>
        <div>
          <p className="text-sidebar-foreground text-xs leading-none font-semibold tracking-tight">
            CloudKitchen
          </p>
          <p className="text-muted-foreground text-[10px]">Operations Hub</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-3">
        {navItems.map((group) => {
          const visibleItems = group.items.filter((item) => item.roles.includes(role));
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.group} className="mb-4">
              <p className="text-muted-foreground mb-1 px-4 text-[10px] font-semibold tracking-wider uppercase">
                {group.group}
              </p>
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "group flex items-center gap-2.5 px-4 py-1.5 text-xs font-medium transition-colors",
                      active
                        ? "bg-sidebar-accent text-sidebar-primary"
                        : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground",
                    )}
                  >
                    <Icon className="size-3.5 shrink-0" />
                    {item.label}
                    {active && <ChevronRight className="text-sidebar-primary/60 ml-auto size-3" />}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Role badge */}
      <div className="border-border border-t px-4 py-3">
        <p className="text-muted-foreground text-[10px]">Logged in as</p>
        <p className="text-sidebar-foreground mt-0.5 text-xs font-medium capitalize">
          {role.replace(/_/g, " ")}
        </p>
      </div>
    </aside>
  );
}
