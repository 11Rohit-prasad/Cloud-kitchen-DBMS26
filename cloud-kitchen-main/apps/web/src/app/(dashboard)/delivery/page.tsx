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
  DialogFooter,
  DialogBody,
  DialogTrigger,
} from "@cloud-kitchen/ui/components/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cloud-kitchen/ui/components/select";
import { Truck, MapPin, RefreshCw, Plus } from "lucide-react";
import { toast } from "sonner";
import Topbar from "@/components/topbar";

const DELIVERY_STATUS_BADGE: Record<
  string,
  "default" | "secondary" | "success" | "warning" | "info" | "destructive"
> = {
  assigned: "info",
  picked_up: "warning",
  in_transit: "secondary",
  delivered: "success",
  failed: "destructive",
};

export default function DeliveryPage() {
  const qc = useQueryClient();

  const { data: assignments = [], isLoading } = useQuery(trpc.delivery.list.queryOptions());

  // Counts
  const active = assignments.filter((a) =>
    ["assigned", "picked_up", "in_transit"].includes(a.status),
  ).length;
  const delivered = assignments.filter((a) => a.status === "delivered").length;
  const failed = assignments.filter((a) => a.status === "failed").length;

  const updateStatus = useMutation(
    trpc.delivery.updateStatus.mutationOptions({
      onSuccess: () => {
        toast.success("Delivery status updated");
        qc.invalidateQueries({ queryKey: trpc.delivery.list.queryKey() });
      },
      onError: (e) => toast.error(e.message),
    }),
  );

  const statusOptions: Array<{
    value: "assigned" | "picked_up" | "in_transit" | "delivered" | "failed";
    label: string;
  }> = [
    { value: "assigned", label: "Assigned" },
    { value: "picked_up", label: "Picked Up" },
    { value: "in_transit", label: "In Transit" },
    { value: "delivered", label: "Delivered" },
    { value: "failed", label: "Failed" },
  ];

  return (
    <div className="flex flex-col overflow-hidden">
      <Topbar title="Delivery Tracking" />
      <main className="flex-1 space-y-5 overflow-y-auto p-5">
        {/* Summary */}
        <div className="grid grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-4">
              <p className="text-muted-foreground text-xs">Active Deliveries</p>
              <p className="text-2xl font-bold text-blue-600">{active}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <p className="text-muted-foreground text-xs">Delivered Today</p>
              <p className="text-2xl font-bold text-green-600">{delivered}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <p className="text-muted-foreground text-xs">Failed</p>
              <p className="text-2xl font-bold text-red-600">{failed}</p>
            </CardContent>
          </Card>
        </div>

        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">All Deliveries</h2>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => qc.invalidateQueries({ queryKey: trpc.delivery.list.queryKey() })}
            >
              <RefreshCw className="mr-1 size-3.5" />
              Refresh
            </Button>
            <AssignDeliveryDialog />
          </div>
        </div>

        {/* Table */}
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Driver</TableHead>
                  <TableHead>Address</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Assigned</TableHead>
                  <TableHead>Delivered</TableHead>
                  <TableHead>Update</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-muted-foreground py-8 text-center">
                      Loading…
                    </TableCell>
                  </TableRow>
                ) : assignments.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-muted-foreground py-12 text-center">
                      <Truck className="mx-auto mb-2 size-8 opacity-30" />
                      No delivery assignments yet
                    </TableCell>
                  </TableRow>
                ) : (
                  assignments.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="font-mono">#{a.order.id.slice(0, 8)}</TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium">{a.order.customer.name}</p>
                          <p className="text-muted-foreground text-[10px]">
                            {a.order.customer.phone}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>{a.deliveryUser.name}</TableCell>
                      <TableCell>
                        <div className="flex max-w-48 items-start gap-1">
                          <MapPin className="text-muted-foreground mt-0.5 size-3 shrink-0" />
                          <span className="line-clamp-2 text-xs">{a.deliveryAddress}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={DELIVERY_STATUS_BADGE[a.status]}>
                          {a.status.replace(/_/g, " ")}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {new Date(a.assignedAt).toLocaleString("en-IN", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {a.deliveredAt
                          ? new Date(a.deliveredAt).toLocaleTimeString("en-IN", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "—"}
                      </TableCell>
                      <TableCell>
                        {a.status !== "delivered" && a.status !== "failed" && (
                          <Select
                            value={a.status}
                            onValueChange={(v) =>
                              updateStatus.mutate({
                                assignmentId: a.id,
                                status: v as typeof a.status,
                              })
                            }
                          >
                            <SelectTrigger className="h-6 w-28 text-[10px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {statusOptions.map((o) => (
                                <SelectItem key={o.value} value={o.value}>
                                  {o.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

// ── Assign Delivery Dialog ────────────────────────────────────────────────────

function AssignDeliveryDialog() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ orderId: "", deliveryUserId: "", deliveryAddress: "" });

  // Fetch orders that are ready for delivery
  const { data: orders = [] } = useQuery(trpc.orders.list.queryOptions({ status: "ready" }));

  const assignMutation = useMutation(
    trpc.delivery.assign.mutationOptions({
      onSuccess: () => {
        toast.success("Delivery assigned successfully");
        qc.invalidateQueries({ queryKey: trpc.delivery.list.queryKey() });
        qc.invalidateQueries({ queryKey: trpc.orders.list.queryKey() });
        setOpen(false);
        setForm({ orderId: "", deliveryUserId: "", deliveryAddress: "" });
      },
      onError: (e) => toast.error(e.message),
    }),
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger>
        <Button size="sm">
          <Plus className="mr-1 size-3.5" />
          Assign Delivery
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Assign Delivery</DialogTitle>
        </DialogHeader>
        <DialogBody className="space-y-3 pt-0">
          <div className="space-y-1">
            <label className="text-xs font-medium">Order (Ready)</label>
            <select
              className="border-input bg-background flex h-8 w-full rounded-none border px-3 py-1.5 text-xs outline-none"
              value={form.orderId}
              onChange={(e) => {
                const order = orders.find((o) => o.id === e.target.value);
                setForm({
                  ...form,
                  orderId: e.target.value,
                  deliveryAddress: order?.deliveryAddress ?? "",
                });
              }}
            >
              <option value="">Select ready order…</option>
              {orders.map((o) => (
                <option key={o.id} value={o.id}>
                  #{o.id.slice(0, 8)} — {o.customer.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Delivery Address</label>
            <Input
              placeholder="Enter delivery address…"
              value={form.deliveryAddress}
              onChange={(e) => setForm({ ...form, deliveryAddress: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Delivery Staff User ID</label>
            <Input
              placeholder="User UUID…"
              value={form.deliveryUserId}
              onChange={(e) => setForm({ ...form, deliveryUserId: e.target.value })}
            />
            <p className="text-muted-foreground text-[10px]">
              In production, this would be a dropdown of delivery staff.
            </p>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={
              !form.orderId ||
              !form.deliveryUserId ||
              !form.deliveryAddress ||
              assignMutation.isPending
            }
            onClick={() => assignMutation.mutate(form)}
          >
            {assignMutation.isPending ? "Assigning…" : "Assign"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
