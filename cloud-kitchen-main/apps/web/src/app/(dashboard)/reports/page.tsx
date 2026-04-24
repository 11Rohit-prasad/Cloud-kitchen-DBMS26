"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { trpc } from "@/utils/trpc";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@cloud-kitchen/ui/components/card";
import { Badge } from "@cloud-kitchen/ui/components/badge";
import { Button } from "@cloud-kitchen/ui/components/button";
import { Input } from "@cloud-kitchen/ui/components/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@cloud-kitchen/ui/components/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@cloud-kitchen/ui/components/tabs";
import { Download, FileText, TrendingUp, Package, ShoppingCart } from "lucide-react";
import Topbar from "@/components/topbar";

export default function ReportsPage() {
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().split("T")[0];
  });
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().split("T")[0]);

  const { data: orders = [] } = useQuery(trpc.orders.list.queryOptions({ dateFrom, dateTo }));
  const { data: inventory = [] } = useQuery(trpc.inventory.list.queryOptions());
  const { data: topItems = [] } = useQuery(
    trpc.analytics.topSellingItems.queryOptions({ limit: 20 }),
  );
  const { data: activity = [] } = useQuery(
    trpc.analytics.recentActivity.queryOptions({ limit: 50 }),
  );

  // Calculate order summary
  const deliveredOrders = orders.filter((o) => o.status === "delivered");
  const cancelledOrders = orders.filter((o) => o.status === "cancelled");
  const totalRevenue = deliveredOrders.reduce((sum, o) => sum + parseFloat(o.totalAmount), 0);
  const avgOrderValue = deliveredOrders.length > 0 ? totalRevenue / deliveredOrders.length : 0;

  function downloadCSV(data: object[], filename: string) {
    if (!data.length) return;
    const keys = Object.keys(data[0]!);
    const csv = [
      keys.join(","),
      ...data.map((row) =>
        keys.map((k) => JSON.stringify((row as Record<string, unknown>)[k] ?? "")).join(","),
      ),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col overflow-hidden">
      <Topbar title="Reports" />
      <main className="flex-1 space-y-5 overflow-y-auto p-5">
        {/* Date Filter */}
        <Card>
          <CardContent className="pt-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium">From</label>
                <Input
                  type="date"
                  className="h-8 w-36"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium">To</label>
                <Input
                  type="date"
                  className="h-8 w-36"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            {
              label: "Total Orders",
              value: orders.length,
              icon: ShoppingCart,
              color: "text-blue-600",
            },
            {
              label: "Delivered",
              value: deliveredOrders.length,
              icon: TrendingUp,
              color: "text-green-600",
            },
            {
              label: "Revenue",
              value: `₹${totalRevenue.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`,
              icon: FileText,
              color: "text-purple-600",
            },
            {
              label: "Avg Order",
              value: `₹${avgOrderValue.toFixed(0)}`,
              icon: Package,
              color: "text-orange-600",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <Card key={card.label}>
                <CardContent className="pt-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-muted-foreground text-xs">{card.label}</p>
                      <p className={`mt-1 text-xl font-bold ${card.color}`}>{card.value}</p>
                    </div>
                    <Icon className={`size-4 ${card.color}`} />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Tabs defaultValue="orders">
          <TabsList>
            <TabsTrigger value="orders">Orders</TabsTrigger>
            <TabsTrigger value="sales">Sales by Item</TabsTrigger>
            <TabsTrigger value="inventory">Inventory</TabsTrigger>
            <TabsTrigger value="activity">Activity Log</TabsTrigger>
          </TabsList>

          {/* ── Orders Report ── */}
          <TabsContent value="orders">
            <div className="space-y-3">
              <div className="flex justify-end">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    downloadCSV(
                      orders.map((o) => ({
                        id: o.id,
                        customer: o.customer.name,
                        phone: o.customer.phone,
                        type: o.orderType,
                        items: o.items.length,
                        total: o.totalAmount,
                        status: o.status,
                        date: new Date(o.createdAt).toLocaleString("en-IN"),
                      })),
                      "orders-report",
                    )
                  }
                >
                  <Download className="mr-1 size-3.5" />
                  Export CSV
                </Button>
              </div>
              <Card>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Order ID</TableHead>
                        <TableHead>Customer</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Items</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {orders.slice(0, 50).map((order) => (
                        <TableRow key={order.id}>
                          <TableCell className="font-mono text-[10px]">
                            #{order.id.slice(0, 8)}
                          </TableCell>
                          <TableCell>{order.customer.name}</TableCell>
                          <TableCell className="capitalize">
                            {order.orderType.replace(/_/g, " ")}
                          </TableCell>
                          <TableCell>{order.items.length}</TableCell>
                          <TableCell>₹{order.totalAmount}</TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                order.status === "delivered"
                                  ? "success"
                                  : order.status === "cancelled"
                                    ? "destructive"
                                    : "info"
                              }
                            >
                              {order.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {new Date(order.createdAt).toLocaleDateString("en-IN")}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* ── Sales by Item ── */}
          <TabsContent value="sales">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Sales by Menu Item (All Time)</CardTitle>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      downloadCSV(
                        topItems.map((i) => ({
                          name: i.name,
                          unitsSold: i.totalQuantity,
                          revenue: i.totalRevenue,
                        })),
                        "sales-by-item",
                      )
                    }
                  >
                    <Download className="mr-1 size-3.5" />
                    Export
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>#</TableHead>
                      <TableHead>Item</TableHead>
                      <TableHead>Units Sold</TableHead>
                      <TableHead>Revenue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {topItems.map((item, i) => (
                      <TableRow key={item.menuItemId}>
                        <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                        <TableCell className="font-medium">{item.name}</TableCell>
                        <TableCell>{item.totalQuantity}</TableCell>
                        <TableCell>
                          ₹{parseFloat(item.totalRevenue).toLocaleString("en-IN")}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── Inventory Report ── */}
          <TabsContent value="inventory">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Inventory Status</CardTitle>
                    <CardDescription>Current stock levels and valuation</CardDescription>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      downloadCSV(
                        inventory.map((i) => ({
                          ingredient: i.ingredient.name,
                          unit: i.ingredient.unit,
                          currentStock: i.currentStock,
                          minimumStock: i.minimumStock,
                          supplier: i.supplier?.name ?? "",
                          lastRestock: i.lastRestockedAt
                            ? new Date(i.lastRestockedAt).toLocaleDateString("en-IN")
                            : "",
                          status:
                            parseFloat(i.currentStock) <= parseFloat(i.minimumStock) ? "LOW" : "OK",
                        })),
                        "inventory-report",
                      )
                    }
                  >
                    <Download className="mr-1 size-3.5" />
                    Export
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Ingredient</TableHead>
                      <TableHead>Unit</TableHead>
                      <TableHead>Current</TableHead>
                      <TableHead>Minimum</TableHead>
                      <TableHead>Supplier</TableHead>
                      <TableHead>Alert</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {inventory.map((inv) => {
                      const isLow = parseFloat(inv.currentStock) <= parseFloat(inv.minimumStock);
                      return (
                        <TableRow key={inv.id}>
                          <TableCell className="font-medium">{inv.ingredient.name}</TableCell>
                          <TableCell>{inv.ingredient.unit}</TableCell>
                          <TableCell className={isLow ? "font-medium text-amber-600" : ""}>
                            {inv.currentStock}
                          </TableCell>
                          <TableCell>{inv.minimumStock}</TableCell>
                          <TableCell>{inv.supplier?.name ?? "—"}</TableCell>
                          <TableCell>
                            {isLow ? (
                              <Badge variant="warning">Low Stock</Badge>
                            ) : (
                              <Badge variant="success">OK</Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── Activity Log ── */}
          <TabsContent value="activity">
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Action</TableHead>
                      <TableHead>Entity</TableHead>
                      <TableHead>User</TableHead>
                      <TableHead>Details</TableHead>
                      <TableHead>Time</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activity.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell>
                          <Badge variant="secondary">{log.action}</Badge>
                        </TableCell>
                        <TableCell className="capitalize">{log.entityType}</TableCell>
                        <TableCell>{log.user?.name ?? "System"}</TableCell>
                        <TableCell className="text-muted-foreground max-w-48">
                          <pre className="font-mono text-[10px] whitespace-pre-wrap">
                            {JSON.stringify(log.details, null, 1).slice(0, 80)}
                          </pre>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {new Date(log.createdAt).toLocaleString("en-IN", {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
