"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { trpc } from "@/utils/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@cloud-kitchen/ui/components/card";
import { Badge } from "@cloud-kitchen/ui/components/badge";
import { Button } from "@cloud-kitchen/ui/components/button";
import { Input } from "@cloud-kitchen/ui/components/input";
import { Progress } from "@cloud-kitchen/ui/components/progress";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@cloud-kitchen/ui/components/tabs";
import { Textarea } from "@cloud-kitchen/ui/components/textarea";
import { Plus, AlertTriangle, PackagePlus, PackageMinus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import Topbar from "@/components/topbar";

export default function InventoryPage() {
  const qc = useQueryClient();
  const { data: inventory = [], isLoading } = useQuery(trpc.inventory.list.queryOptions());
  const { data: lowStock = [] } = useQuery(trpc.inventory.getLowStock.queryOptions());

  function stockPct(current: string, minimum: string) {
    const pct = Math.round((parseFloat(current) / Math.max(parseFloat(minimum) * 2, 0.01)) * 100);
    return Math.min(pct, 100);
  }

  return (
    <div className="flex flex-col overflow-hidden">
      <Topbar title="Inventory Management" />
      <main className="flex-1 space-y-5 overflow-y-auto p-5">
        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Card>
            <CardContent className="pt-4">
              <p className="text-muted-foreground text-xs">Total Ingredients</p>
              <p className="mt-1 text-2xl font-bold">{inventory.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <p className="text-muted-foreground text-xs">Low Stock Alerts</p>
              <p className="mt-1 text-2xl font-bold text-amber-600">{lowStock.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <p className="text-muted-foreground text-xs">Healthy Stock</p>
              <p className="mt-1 text-2xl font-bold text-green-600">
                {inventory.length - lowStock.length}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <p className="text-muted-foreground text-xs">Suppliers Active</p>
              <p className="mt-1 text-2xl font-bold">
                {new Set(inventory.map((i) => i.supplierId).filter(Boolean)).size}
              </p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="stock">
          <div className="flex items-center justify-between">
            <TabsList>
              <TabsTrigger value="stock">
                Stock Levels
                {lowStock.length > 0 && (
                  <Badge variant="destructive" className="ml-1.5">
                    {lowStock.length}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="suppliers">Suppliers</TabsTrigger>
            </TabsList>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => qc.invalidateQueries({ queryKey: trpc.inventory.list.queryKey() })}
              >
                <RefreshCw className="mr-1 size-3.5" />
                Refresh
              </Button>
              <AddStockRecordDialog />
            </div>
          </div>

          {/* ── Stock Tab ── */}
          <TabsContent value="stock">
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Ingredient</TableHead>
                      <TableHead>Unit</TableHead>
                      <TableHead>Current Stock</TableHead>
                      <TableHead>Min Stock</TableHead>
                      <TableHead>Level</TableHead>
                      <TableHead>Supplier</TableHead>
                      <TableHead>Last Restock</TableHead>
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
                    ) : (
                      inventory.map((inv) => {
                        const pct = stockPct(inv.currentStock, inv.minimumStock);
                        const isLow = parseFloat(inv.currentStock) <= parseFloat(inv.minimumStock);
                        return (
                          <TableRow key={inv.id}>
                            <TableCell className="font-medium">
                              {isLow && (
                                <AlertTriangle className="mr-1 inline size-3 text-amber-500" />
                              )}
                              {inv.ingredient.name}
                            </TableCell>
                            <TableCell>{inv.ingredient.unit}</TableCell>
                            <TableCell>
                              <span className={isLow ? "font-medium text-amber-600" : ""}>
                                {inv.currentStock}
                              </span>
                            </TableCell>
                            <TableCell>{inv.minimumStock}</TableCell>
                            <TableCell className="w-28">
                              <Progress
                                value={pct}
                                className={`h-1.5 ${isLow ? "[&>div]:bg-amber-500" : "[&>div]:bg-green-500"}`}
                              />
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {inv.supplier?.name ?? "—"}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {inv.lastRestockedAt
                                ? new Date(inv.lastRestockedAt).toLocaleDateString("en-IN")
                                : "—"}
                            </TableCell>
                            <TableCell>
                              <div className="flex gap-1">
                                <AdjustStockDialog inv={inv} type="add" />
                                <AdjustStockDialog inv={inv} type="remove" />
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── Suppliers Tab ── */}
          <TabsContent value="suppliers">
            <SuppliersTab />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

// ── Adjust Stock Dialog ───────────────────────────────────────────────────────

function AdjustStockDialog({ inv, type }: { inv: any; type: "add" | "remove" }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");

  const adjustMutation = useMutation(
    trpc.inventory.adjustStock.mutationOptions({
      onSuccess: (data) => {
        toast.success(
          `Stock ${type === "add" ? "added" : "removed"}. New: ${data.newStock} ${inv.ingredient.unit}`,
        );
        qc.invalidateQueries({ queryKey: trpc.inventory.list.queryKey() });
        qc.invalidateQueries({ queryKey: trpc.inventory.getLowStock.queryKey() });
        setOpen(false);
        setQuantity("");
        setReason("");
      },
      onError: (e) => toast.error(e.message),
    }),
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger>
        <Button variant="outline" size="icon-xs" title={type === "add" ? "Restock" : "Deduct"}>
          {type === "add" ? (
            <PackagePlus className="size-3.5 text-green-600" />
          ) : (
            <PackageMinus className="size-3.5 text-red-600" />
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>
            {type === "add" ? "Restock" : "Deduct"} — {inv.ingredient.name}
          </DialogTitle>
        </DialogHeader>
        <DialogBody className="space-y-3 pt-0">
          <p className="text-muted-foreground text-xs">
            Current:{" "}
            <strong>
              {inv.currentStock} {inv.ingredient.unit}
            </strong>
          </p>
          <div className="space-y-1">
            <label className="text-xs font-medium">Quantity ({inv.ingredient.unit})</label>
            <Input
              type="number"
              placeholder="0.0"
              min="0.001"
              step="0.001"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Reason</label>
            <Textarea
              rows={2}
              placeholder={type === "add" ? "Supplier delivery…" : "Kitchen use / wastage…"}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={!quantity || !reason || adjustMutation.isPending}
            onClick={() =>
              adjustMutation.mutate({
                inventoryId: inv.id,
                quantity: type === "add" ? parseFloat(quantity) : -parseFloat(quantity),
                reason,
              })
            }
          >
            {adjustMutation.isPending ? "Saving…" : type === "add" ? "Add Stock" : "Deduct"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Add Stock Record Dialog ───────────────────────────────────────────────────

function AddStockRecordDialog() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const { data: ingredients = [] } = useQuery(trpc.menu.listIngredients.queryOptions());
  const [form, setForm] = useState({ ingredientId: "", currentStock: "", minimumStock: "10" });

  const createMutation = useMutation(
    trpc.inventory.createInventoryRecord.mutationOptions({
      onSuccess: () => {
        toast.success("Inventory record created");
        qc.invalidateQueries({ queryKey: trpc.inventory.list.queryKey() });
        setOpen(false);
        setForm({ ingredientId: "", currentStock: "", minimumStock: "10" });
      },
      onError: (e) => toast.error(e.message),
    }),
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger>
        <Button size="sm">
          <Plus className="mr-1 size-3.5" />
          Add Record
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Create Inventory Record</DialogTitle>
        </DialogHeader>
        <DialogBody className="space-y-3 pt-0">
          <div className="space-y-1">
            <label className="text-xs font-medium">Ingredient</label>
            <select
              className="border-input bg-background flex h-8 w-full rounded-none border px-3 py-1.5 text-xs outline-none"
              value={form.ingredientId}
              onChange={(e) => setForm({ ...form, ingredientId: e.target.value })}
            >
              <option value="">Select ingredient…</option>
              {ingredients.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.unit})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium">Current Stock</label>
              <Input
                type="number"
                placeholder="0"
                value={form.currentStock}
                onChange={(e) => setForm({ ...form, currentStock: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Min Stock</label>
              <Input
                type="number"
                placeholder="10"
                value={form.minimumStock}
                onChange={(e) => setForm({ ...form, minimumStock: e.target.value })}
              />
            </div>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={!form.ingredientId || !form.currentStock || createMutation.isPending}
            onClick={() =>
              createMutation.mutate({
                ingredientId: form.ingredientId,
                currentStock: parseFloat(form.currentStock),
                minimumStock: parseFloat(form.minimumStock),
              })
            }
          >
            Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Suppliers Tab ─────────────────────────────────────────────────────────────

function SuppliersTab() {
  const qc = useQueryClient();
  const { data: suppliers = [] } = useQuery(trpc.inventory.listSuppliers.queryOptions());
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    contactPerson: "",
    email: "",
    phone: "",
    address: "",
  });

  const createMutation = useMutation(
    trpc.inventory.createSupplier.mutationOptions({
      onSuccess: () => {
        toast.success("Supplier added");
        qc.invalidateQueries({ queryKey: trpc.inventory.listSuppliers.queryKey() });
        setOpen(false);
        setForm({ name: "", contactPerson: "", email: "", phone: "", address: "" });
      },
    }),
  );

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger>
            <Button size="sm">
              <Plus className="mr-1 size-3.5" />
              Add Supplier
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Add Supplier</DialogTitle>
            </DialogHeader>
            <DialogBody className="space-y-3 pt-0">
              {(["name", "contactPerson", "email", "phone", "address"] as const).map((field) => (
                <div key={field} className="space-y-1">
                  <label className="text-xs font-medium capitalize">
                    {field.replace(/([A-Z])/g, " $1")}
                  </label>
                  <Input
                    value={form[field]}
                    onChange={(e) => setForm({ ...form, [field]: e.target.value })}
                  />
                </div>
              ))}
            </DialogBody>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                disabled={!form.name || createMutation.isPending}
                onClick={() => createMutation.mutate(form)}
              >
                Add
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {suppliers.map((s) => (
          <Card key={s.id}>
            <CardHeader>
              <CardTitle>{s.name}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-xs">
              {s.contactPerson && <p>Contact: {s.contactPerson}</p>}
              {s.email && <p className="text-muted-foreground">{s.email}</p>}
              {s.phone && <p className="text-muted-foreground">{s.phone}</p>}
              {s.address && <p className="text-muted-foreground truncate">{s.address}</p>}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
