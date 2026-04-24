"use client";

import { useQuery } from "@tanstack/react-query";
import { trpc } from "@/utils/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@cloud-kitchen/ui/components/card";
import { Badge } from "@cloud-kitchen/ui/components/badge";
import { Skeleton } from "@cloud-kitchen/ui/components/skeleton";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { ShoppingCart, IndianRupee, Clock, Users, AlertTriangle } from "lucide-react";
import Topbar from "@/components/topbar";

const STATUS_COLORS: Record<string, string> = {
  pending: "#f59e0b",
  confirmed: "#3b82f6",
  preparing: "#8b5cf6",
  ready: "#10b981",
  out_for_delivery: "#06b6d4",
  delivered: "#22c55e",
  cancelled: "#ef4444",
};

export default function DashboardPage() {
  const { data: summary, isLoading: loadingSummary } = useQuery(
    trpc.analytics.dashboardSummary.queryOptions(),
  );
  const { data: revenue = [] } = useQuery(trpc.analytics.revenueByDay.queryOptions({ days: 14 }));
  const { data: statusDist = [] } = useQuery(trpc.analytics.orderStatusDistribution.queryOptions());
  const { data: topItems = [] } = useQuery(
    trpc.analytics.topSellingItems.queryOptions({ limit: 5 }),
  );
  const { data: lowStock = [] } = useQuery(trpc.analytics.lowStockItems.queryOptions());
  const { data: activity = [] } = useQuery(
    trpc.analytics.recentActivity.queryOptions({ limit: 8 }),
  );

  const summaryCards = [
    {
      label: "Orders Today",
      value: summary?.totalOrdersToday ?? "-",
      icon: ShoppingCart,
      color: "text-blue-600 bg-blue-50 dark:bg-blue-950",
    },
    {
      label: "Revenue Today",
      value: summary
        ? `₹${Number(summary.revenueToday).toLocaleString("en-IN", { minimumFractionDigits: 0 })}`
        : "-",
      icon: IndianRupee,
      color: "text-green-600 bg-green-50 dark:bg-green-950",
    },
    {
      label: "Pending Orders",
      value: summary?.pendingOrders ?? "-",
      icon: Clock,
      color: "text-amber-600 bg-amber-50 dark:bg-amber-950",
    },
    {
      label: "Total Customers",
      value: summary?.totalCustomers ?? "-",
      icon: Users,
      color: "text-purple-600 bg-purple-50 dark:bg-purple-950",
    },
  ];

  const revenueChartData = revenue.map((d) => ({
    date: new Date(d.date).toLocaleDateString("en-IN", { month: "short", day: "numeric" }),
    revenue: parseFloat(d.revenue),
    orders: Number(d.orderCount),
  }));

  const pieData = statusDist.map((d) => ({
    name: (d.status as string).replace(/_/g, " "),
    value: Number(d.count),
    color: STATUS_COLORS[d.status as string] ?? "#6b7280",
  }));

  const actionLabel: Record<string, string> = {
    ORDER_PLACED: "Order Placed",
    ORDER_STATUS_CHANGED: "Status Updated",
    RESTOCK: "Restocked",
    CONSUME: "Stock Used",
    TASK_COMPLETED: "Task Done",
    DELIVERY_ASSIGNED: "Delivery Assigned",
    USER_CREATED: "User Created",
    USER_UPDATED: "User Updated",
    USER_DELETED: "User Deleted",
    USER_BANNED: "User Banned",
    USER_UNBANNED: "User Unbanned",
    USER_ROLE_CHANGED: "User Role Changed",
  };

  return (
    <div className="flex flex-col overflow-hidden">
      <Topbar title="Dashboard" />
      <main className="flex-1 space-y-5 overflow-y-auto p-5">
        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {summaryCards.map((card) => {
            const Icon = card.icon;
            return (
              <Card key={card.label}>
                <CardContent className="pt-4">
                  {loadingSummary ? (
                    <Skeleton className="h-16" />
                  ) : (
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-muted-foreground text-xs">{card.label}</p>
                        <p className="mt-1 text-2xl font-bold tracking-tight">{card.value}</p>
                      </div>
                      <div className={`rounded-none p-2 ${card.color}`}>
                        <Icon className="size-4" />
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Charts Row 1 */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Revenue Area Chart */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Revenue — Last 14 Days</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart
                  data={revenueChartData}
                  margin={{ top: 4, right: 8, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 0,
                      fontSize: 11,
                    }}
                    formatter={(val) => [`₹${Number(val).toLocaleString()}`, "Revenue"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    fill="url(#colorRevenue)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Order Status Pie */}
          <Card>
            <CardHeader>
              <CardTitle>Orders by Status</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {pieData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 0,
                      fontSize: 11,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        {/* Charts Row 2 */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Top Selling */}
          <Card>
            <CardHeader>
              <CardTitle>Top Selling Items</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart
                  data={topItems}
                  layout="vertical"
                  margin={{ top: 0, right: 8, left: 60, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="hsl(var(--border))"
                    horizontal={false}
                  />
                  <XAxis type="number" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                  <YAxis
                    dataKey="name"
                    type="category"
                    tick={{ fontSize: 10 }}
                    tickLine={false}
                    axisLine={false}
                    width={56}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 0,
                      fontSize: 11,
                    }}
                  />
                  <Bar dataKey="totalQuantity" fill="#8b5cf6" radius={0} name="Units Sold" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Low Stock */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Low Stock Alerts</CardTitle>
                {lowStock.length > 0 && <Badge variant="destructive">{lowStock.length}</Badge>}
              </div>
            </CardHeader>
            <CardContent>
              {lowStock.length === 0 ? (
                <p className="text-muted-foreground py-4 text-center text-xs">
                  All stock levels healthy ✓
                </p>
              ) : (
                <div className="space-y-2">
                  {lowStock.slice(0, 6).map((item) => (
                    <div key={item.id} className="flex items-center gap-2">
                      <AlertTriangle className="size-3 shrink-0 text-amber-500" />
                      <span className="flex-1 truncate text-xs">{item.ingredient.name}</span>
                      <Badge variant="warning" className="shrink-0 text-[10px]">
                        {item.currentStock} {item.ingredient.unit}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Activity */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2.5">
                {activity.map((log) => (
                  <div key={log.id} className="flex items-start gap-2">
                    <div className="bg-primary mt-1 size-1.5 shrink-0 rounded-full" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs leading-tight font-medium">
                        {actionLabel[log.action] ?? log.action}
                        {log.user && (
                          <span className="text-muted-foreground font-normal">
                            {" "}
                            by {log.user.name}
                          </span>
                        )}
                      </p>
                      <p className="text-muted-foreground text-[10px]">
                        {new Date(log.createdAt).toLocaleString("en-IN", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                  </div>
                ))}
                {activity.length === 0 && (
                  <p className="text-muted-foreground py-4 text-center text-xs">No activity yet</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
