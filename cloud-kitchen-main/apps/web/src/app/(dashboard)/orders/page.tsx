"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { trpc } from "@/utils/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@cloud-kitchen/ui/components/card";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogBody,
} from "@cloud-kitchen/ui/components/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cloud-kitchen/ui/components/select";
import { Textarea } from "@cloud-kitchen/ui/components/textarea";
import { Plus, Search, RefreshCw, Eye } from "lucide-react";
import { toast } from "sonner";
import Topbar from "@/components/topbar";

const STATUS_BADGE: Record<
  string,
  "default" | "secondary" | "success" | "warning" | "info" | "destructive"
> = {
  pending: "warning",
  confirmed: "info",
  preparing: "secondary",
  ready: "success",
  out_for_delivery: "info",
  delivered: "success",
  cancelled: "destructive",
};

type OrderStatus =
  | "pending"
  | "confirmed"
  | "preparing"
  | "ready"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";

function PlaceOrderDialog() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<string>("");
  const [orderType, setOrderType] = useState<"dine_in" | "takeaway" | "delivery">("dine_in");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card" | "online" | "upi">("cash");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<
    Array<{ menuItemId: string; quantity: number; name: string; price: string }>
  >([]);

  const { data: customers = [] } = useQuery(
    trpc.orders.listCustomers.queryOptions({ search: customerSearch || undefined }),
  );
  const { data: menuItems = [] } = useQuery(
    trpc.menu.listItems.queryOptions({ isAvailable: true }),
  );

  const placeMutation = useMutation(
    trpc.orders.placeOrder.mutationOptions({
      onSuccess: (data) => {
        toast.success(`Order placed! ID: ${data.orderId.slice(0, 8)}… Total: ₹${data.totalAmount}`);
        qc.invalidateQueries({ queryKey: trpc.orders.list.queryKey() });
        qc.invalidateQueries({ queryKey: trpc.analytics.dashboardSummary.queryKey() });
        setOpen(false);
        resetForm();
      },
    }),
  );

  function resetForm() {
    setSelectedCustomer("");
    setOrderType("dine_in");
    setPaymentMethod("cash");
    setDeliveryAddress("");
    setNotes("");
    setItems([]);
    setCustomerSearch("");
  }

  function addItem(menuItemId: string) {
    const mi = menuItems.find((m) => m.id === menuItemId);
    if (!mi) return;
    const existing = items.find((i) => i.menuItemId === menuItemId);
    if (existing) {
      setItems(
        items.map((i) => (i.menuItemId === menuItemId ? { ...i, quantity: i.quantity + 1 } : i)),
      );
    } else {
      setItems([...items, { menuItemId, quantity: 1, name: mi.name, price: mi.price }]);
    }
  }

  function updateQty(menuItemId: string, qty: number) {
    if (qty <= 0) {
      setItems(items.filter((i) => i.menuItemId !== menuItemId));
    } else {
      setItems(items.map((i) => (i.menuItemId === menuItemId ? { ...i, quantity: qty } : i)));
    }
  }

  const total = items.reduce((sum, i) => sum + parseFloat(i.price) * i.quantity, 0);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger>
        <Button size="sm">
          <Plus className="mr-1 size-3.5" />
          New Order
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Place New Order</DialogTitle>
        </DialogHeader>
        <DialogBody className="space-y-4 pt-2">
          {/* Customer */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Customer</label>
            <Input
              placeholder="Search customer by name or phone…"
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
              className="h-8"
            />
            {customers.length > 0 && (
              <div className="border-border max-h-32 overflow-y-auto rounded-none border">
                {customers.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedCustomer(c.id);
                      setCustomerSearch(c.name);
                    }}
                    className={`hover:bg-muted w-full px-3 py-1.5 text-left text-xs transition-colors ${
                      selectedCustomer === c.id ? "bg-muted" : ""
                    }`}
                  >
                    {c.name} — {c.phone}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Order type + payment */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Order Type</label>
              <Select value={orderType} onValueChange={(v) => setOrderType(v as typeof orderType)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="dine_in">Dine In</SelectItem>
                  <SelectItem value="takeaway">Takeaway</SelectItem>
                  <SelectItem value="delivery">Delivery</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Payment Method</label>
              <Select
                value={paymentMethod}
                onValueChange={(v) => setPaymentMethod(v as typeof paymentMethod)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="online">Online</SelectItem>
                  <SelectItem value="upi">UPI</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {orderType === "delivery" && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Delivery Address</label>
              <Textarea
                rows={2}
                placeholder="Enter delivery address…"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
              />
            </div>
          )}

          {/* Menu items */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Add Items</label>
            <div className="border-border grid max-h-40 grid-cols-2 gap-1.5 overflow-y-auto rounded-none border p-2">
              {menuItems.map((mi) => (
                <button
                  key={mi.id}
                  type="button"
                  onClick={() => addItem(mi.id)}
                  className="border-border hover:bg-muted flex items-center justify-between rounded-none border px-2.5 py-1.5 text-left text-xs transition-colors"
                >
                  <span className="truncate">{mi.name}</span>
                  <span className="text-muted-foreground ml-1 shrink-0">₹{mi.price}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Cart */}
          {items.length > 0 && (
            <div className="space-y-1">
              <label className="text-xs font-medium">Cart</label>
              {items.map((item) => (
                <div
                  key={item.menuItemId}
                  className="border-border flex items-center gap-2 border-b py-1"
                >
                  <span className="flex-1 text-xs">{item.name}</span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="icon-xs"
                      onClick={() => updateQty(item.menuItemId, item.quantity - 1)}
                    >
                      −
                    </Button>
                    <span className="w-6 text-center text-xs">{item.quantity}</span>
                    <Button
                      variant="outline"
                      size="icon-xs"
                      onClick={() => updateQty(item.menuItemId, item.quantity + 1)}
                    >
                      +
                    </Button>
                  </div>
                  <span className="w-16 text-right text-xs font-medium">
                    ₹{(parseFloat(item.price) * item.quantity).toFixed(2)}
                  </span>
                </div>
              ))}
              <div className="flex justify-end pt-1">
                <span className="text-sm font-bold">Total: ₹{total.toFixed(2)}</span>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-medium">Notes</label>
            <Textarea
              rows={2}
              placeholder="Special instructions…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={!selectedCustomer || items.length === 0 || placeMutation.isPending}
            onClick={() =>
              placeMutation.mutate({
                customerId: selectedCustomer,
                orderType,
                items: items.map((i) => ({ menuItemId: i.menuItemId, quantity: i.quantity })),
                deliveryAddress: orderType === "delivery" ? deliveryAddress : undefined,
                notes: notes || undefined,
                paymentMethod,
              })
            }
          >
            {placeMutation.isPending ? "Placing…" : `Place Order — ₹${total.toFixed(2)}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function OrdersPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "">("");
  const [selectedOrder, setSelectedOrder] = useState<string | null>(null);

  const { data: orders = [], isLoading } = useQuery(
    trpc.orders.list.queryOptions(statusFilter ? { status: statusFilter } : undefined),
  );

  const { data: orderDetail } = useQuery({
    ...trpc.orders.getById.queryOptions({ id: selectedOrder! }),
    enabled: !!selectedOrder,
  });

  const updateStatus = useMutation(
    trpc.orders.updateStatus.mutationOptions({
      onSuccess: () => {
        toast.success("Order status updated");
        qc.invalidateQueries({ queryKey: trpc.orders.list.queryKey() });
      },
    }),
  );

  const statusOptions: Array<{ value: OrderStatus | ""; label: string }> = [
    { value: "", label: "All Orders" },
    { value: "pending", label: "Pending" },
    { value: "confirmed", label: "Confirmed" },
    { value: "preparing", label: "Preparing" },
    { value: "ready", label: "Ready" },
    { value: "out_for_delivery", label: "Out for Delivery" },
    { value: "delivered", label: "Delivered" },
    { value: "cancelled", label: "Cancelled" },
  ];

  return (
    <div className="flex flex-col overflow-hidden">
      <Topbar title="Orders" />
      <main className="flex-1 space-y-4 overflow-y-auto p-5">
        {/* Header */}
        <div className="flex flex-wrap items-center gap-3">
          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter((v ?? "") as OrderStatus | "")}
          >
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              {statusOptions.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="sm"
            onClick={() => qc.invalidateQueries({ queryKey: trpc.orders.list.queryKey() })}
          >
            <RefreshCw className="mr-1 size-3.5" />
            Refresh
          </Button>
          <div className="ml-auto">
            <PlaceOrderDialog />
          </div>
        </div>

        {/* Orders Table */}
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order ID</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-muted-foreground py-8 text-center">
                      Loading…
                    </TableCell>
                  </TableRow>
                ) : orders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-muted-foreground py-8 text-center">
                      No orders found
                    </TableCell>
                  </TableRow>
                ) : (
                  orders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-mono">#{order.id.slice(0, 8)}</TableCell>
                      <TableCell>{order.customer.name}</TableCell>
                      <TableCell className="capitalize">
                        {order.orderType.replace(/_/g, " ")}
                      </TableCell>
                      <TableCell>{order.items.length}</TableCell>
                      <TableCell className="font-medium">₹{order.totalAmount}</TableCell>
                      <TableCell>
                        <Badge variant={STATUS_BADGE[order.status] ?? "default"}>
                          {order.status.replace(/_/g, " ")}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {new Date(order.createdAt).toLocaleString("en-IN", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => setSelectedOrder(order.id)}
                          >
                            <Eye className="size-3.5" />
                          </Button>
                          {order.status !== "delivered" && order.status !== "cancelled" && (
                            <Select
                              value={order.status}
                              onValueChange={(v) =>
                                updateStatus.mutate({ id: order.id, status: v as OrderStatus })
                              }
                            >
                              <SelectTrigger className="h-6 w-28 text-[10px]">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {statusOptions.slice(1).map((o) => (
                                  <SelectItem key={o.value} value={o.value}>
                                    {o.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Order Detail Modal */}
        <Dialog open={!!selectedOrder} onOpenChange={(open) => !open && setSelectedOrder(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Order #{selectedOrder?.slice(0, 8)}</DialogTitle>
            </DialogHeader>
            {orderDetail && (
              <DialogBody className="space-y-4 pt-0">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <p className="text-muted-foreground">Customer</p>
                    <p className="font-medium">{orderDetail.customer.name}</p>
                    <p className="text-muted-foreground">{orderDetail.customer.phone}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Status</p>
                    <Badge variant={STATUS_BADGE[orderDetail.status] ?? "default"}>
                      {orderDetail.status.replace(/_/g, " ")}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Type</p>
                    <p className="font-medium capitalize">
                      {orderDetail.orderType.replace(/_/g, " ")}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Payment</p>
                    <p className="font-medium capitalize">
                      {orderDetail.payment?.method} —{" "}
                      <Badge
                        variant={
                          orderDetail.payment?.status === "completed" ? "success" : "warning"
                        }
                      >
                        {orderDetail.payment?.status}
                      </Badge>
                    </p>
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-medium">Items</p>
                  <div className="space-y-1">
                    {orderDetail.items.map((item) => (
                      <div
                        key={item.id}
                        className="border-border flex items-center justify-between border-b py-1 text-xs"
                      >
                        <span>
                          {item.menuItem.name} × {item.quantity}
                        </span>
                        <span className="font-medium">₹{item.subtotal}</span>
                      </div>
                    ))}
                    <div className="flex justify-end pt-1">
                      <span className="text-sm font-bold">₹{orderDetail.totalAmount}</span>
                    </div>
                  </div>
                </div>

                {orderDetail.notes && (
                  <div>
                    <p className="text-muted-foreground text-xs">Notes: {orderDetail.notes}</p>
                  </div>
                )}
              </DialogBody>
            )}
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}
