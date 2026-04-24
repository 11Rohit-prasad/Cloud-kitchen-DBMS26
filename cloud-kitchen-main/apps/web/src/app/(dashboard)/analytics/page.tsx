"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { trpc } from "@/utils/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@cloud-kitchen/ui/components/card";
import { Badge } from "@cloud-kitchen/ui/components/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cloud-kitchen/ui/components/select";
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
import Topbar from "@/components/topbar";

const ORDER_TYPE_COLORS = {
  dine_in: "#3b82f6",
  takeaway: "#8b5cf6",
  delivery: "#10b981",
};

export default function AnalyticsPage() {
  const [days, setDays] = useState(30);

  const { data: revenue = [] } = useQuery(trpc.analytics.revenueByDay.queryOptions({ days }));
  const { data: statusDist = [] } = useQuery(trpc.analytics.orderStatusDistribution.queryOptions());
  const { data: topItems = [] } = useQuery(
    trpc.analytics.topSellingItems.queryOptions({ limit: 10 }),
  );
  const { data: orderTypes = [] } = useQuery(trpc.analytics.ordersByType.queryOptions());
  const { data: summary } = useQuery(trpc.analytics.dashboardSummary.queryOptions());

  const revenueData = revenue.map((d) => ({
    date: new Date(d.date).toLocaleDateString("en-IN", { month: "short", day: "numeric" }),
    revenue: parseFloat(d.revenue),
    orders: Number(d.orderCount),
  }));

  const orderTypePie = orderTypes.map((t) => ({
    name: (t.orderType as string).replace(/_/g, " "),
    value: Number(t.count),
    revenue: parseFloat(t.revenue),
    color: ORDER_TYPE_COLORS[t.orderType as keyof typeof ORDER_TYPE_COLORS] ?? "#6b7280",
  }));

  const totalRevenue = revenue.reduce((s, d) => s + parseFloat(d.revenue), 0);
  const totalOrders = revenue.reduce((s, d) => s + Number(d.orderCount), 0);
  const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  return (
    <div className="flex flex-col overflow-hidden">
      <Topbar title="Analytics" />
      <main className="flex-1 space-y-5 overflow-y-auto p-5">
        {/* Period Selector */}
        <div className="flex items-center gap-3">
          <p className="text-muted-foreground text-xs">Showing data for</p>
          <Select value={String(days)} onValueChange={(v) => setDays(parseInt(v ?? "30"))}>
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Last 7 days</SelectItem>
              <SelectItem value="14">Last 14 days</SelectItem>
              <SelectItem value="30">Last 30 days</SelectItem>
              <SelectItem value="60">Last 60 days</SelectItem>
              <SelectItem value="90">Last 90 days</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            {
              label: "Total Revenue",
              value: `₹${totalRevenue.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`,
              color: "text-green-600",
            },
            { label: "Total Orders", value: totalOrders, color: "text-blue-600" },
            {
              label: "Avg Order Value",
              value: `₹${avgOrderValue.toFixed(0)}`,
              color: "text-purple-600",
            },
            {
              label: "Total Customers",
              value: summary?.totalCustomers ?? 0,
              color: "text-orange-600",
            },
          ].map((kpi) => (
            <Card key={kpi.label}>
              <CardContent className="pt-4">
                <p className="text-muted-foreground text-xs">{kpi.label}</p>
                <p className={`mt-1 text-2xl font-bold ${kpi.color}`}>{kpi.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Revenue + Orders Over Time */}
        <Card>
          <CardHeader>
            <CardTitle>Revenue & Orders Over Time</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={revenueData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                <YAxis yAxisId="left" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 0,
                    fontSize: 11,
                  }}
                  formatter={(val, name) =>
                    name === "revenue"
                      ? [`₹${Number(val).toLocaleString()}`, "Revenue"]
                      : [val, "Orders"]
                  }
                />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="revenue"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  fill="url(#rev)"
                />
                <Area
                  yAxisId="right"
                  type="monotone"
                  dataKey="orders"
                  stroke="#8b5cf6"
                  strokeWidth={1.5}
                  fill="none"
                  strokeDasharray="4 2"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Bottom Charts */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Top Items */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Top Selling Items</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  data={topItems}
                  layout="vertical"
                  margin={{ top: 0, right: 8, left: 80, bottom: 0 }}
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
                    width={76}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 0,
                      fontSize: 11,
                    }}
                  />
                  <Bar dataKey="totalQuantity" fill="#8b5cf6" name="Units Sold" radius={0} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Order Type Distribution */}
          <Card>
            <CardHeader>
              <CardTitle>Order Types</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie
                    data={orderTypePie}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={70}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {orderTypePie.map((entry, i) => (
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

              <div className="mt-2 space-y-1">
                {orderTypePie.map((t) => (
                  <div key={t.name} className="flex items-center justify-between text-xs">
                    <span className="capitalize">{t.name}</span>
                    <span className="font-medium">{t.value} orders</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
