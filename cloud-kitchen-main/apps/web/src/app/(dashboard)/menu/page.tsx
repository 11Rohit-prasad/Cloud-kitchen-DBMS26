"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@cloud-kitchen/ui/components/tabs";
import { Textarea } from "@cloud-kitchen/ui/components/textarea";
import { Plus, Search, Pencil, Trash2, ToggleLeft, ToggleRight } from "lucide-react";
import { toast } from "sonner";
import Topbar from "@/components/topbar";

export default function MenuPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  const { data: categories = [] } = useQuery(trpc.menu.listCategories.queryOptions());
  const { data: menuItems = [], isLoading } = useQuery(
    trpc.menu.listItems.queryOptions({
      search: search || undefined,
      categoryId: categoryFilter || undefined,
    }),
  );
  const { data: ingredients = [] } = useQuery(trpc.menu.listIngredients.queryOptions());

  const toggleAvailability = useMutation(
    trpc.menu.toggleAvailability.mutationOptions({
      onSuccess: () => {
        toast.success("Availability updated");
        qc.invalidateQueries({ queryKey: trpc.menu.listItems.queryKey() });
      },
    }),
  );

  const deleteItem = useMutation(
    trpc.menu.deleteItem.mutationOptions({
      onSuccess: () => {
        toast.success("Menu item deleted");
        qc.invalidateQueries({ queryKey: trpc.menu.listItems.queryKey() });
      },
    }),
  );

  return (
    <div className="flex flex-col overflow-hidden">
      <Topbar title="Menu Management" />
      <main className="flex-1 space-y-4 overflow-y-auto p-5">
        <Tabs defaultValue="items">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList>
              <TabsTrigger value="items">Menu Items</TabsTrigger>
              <TabsTrigger value="categories">Categories</TabsTrigger>
              <TabsTrigger value="ingredients">Ingredients</TabsTrigger>
            </TabsList>
            <AddItemDialog categories={categories} ingredients={ingredients} />
          </div>

          {/* ── Menu Items Tab ── */}
          <TabsContent value="items" className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="relative max-w-xs flex-1">
                <Search className="text-muted-foreground absolute top-2 left-2.5 size-3.5" />
                <Input
                  className="h-8 pl-8"
                  placeholder="Search items…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Select value={categoryFilter} onValueChange={(v) => setCategoryFilter(v ?? "")}>
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="All categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All categories</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Prep Time</TableHead>
                      <TableHead>Ingredients</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-muted-foreground py-8 text-center">
                          Loading…
                        </TableCell>
                      </TableRow>
                    ) : menuItems.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-muted-foreground py-8 text-center">
                          No items found
                        </TableCell>
                      </TableRow>
                    ) : (
                      menuItems.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell className="font-medium">{item.name}</TableCell>
                          <TableCell>{item.category.name}</TableCell>
                          <TableCell className="font-medium">₹{item.price}</TableCell>
                          <TableCell>{item.preparationTime} min</TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {item.ingredients.slice(0, 3).map((mi) => (
                                <Badge
                                  key={mi.ingredientId}
                                  variant="secondary"
                                  className="text-[10px]"
                                >
                                  {mi.ingredient.name}
                                </Badge>
                              ))}
                              {item.ingredients.length > 3 && (
                                <Badge variant="outline" className="text-[10px]">
                                  +{item.ingredients.length - 3}
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={item.isAvailable ? "success" : "destructive"}>
                              {item.isAvailable ? "Available" : "Unavailable"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                title={item.isAvailable ? "Mark Unavailable" : "Mark Available"}
                                onClick={() =>
                                  toggleAvailability.mutate({
                                    id: item.id,
                                    isAvailable: !item.isAvailable,
                                  })
                                }
                              >
                                {item.isAvailable ? (
                                  <ToggleRight className="size-3.5 text-green-600" />
                                ) : (
                                  <ToggleLeft className="text-muted-foreground size-3.5" />
                                )}
                              </Button>
                              <EditItemDialog
                                item={item}
                                categories={categories}
                                ingredients={ingredients}
                              />
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                className="text-destructive hover:text-destructive"
                                onClick={() => {
                                  if (confirm(`Delete "${item.name}"?`)) {
                                    deleteItem.mutate({ id: item.id });
                                  }
                                }}
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── Categories Tab ── */}
          <TabsContent value="categories">
            <CategoriesTab categories={categories} />
          </TabsContent>

          {/* ── Ingredients Tab ── */}
          <TabsContent value="ingredients">
            <IngredientsTab ingredients={ingredients} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

type Category = {
  id: string;
  name: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  menuItems: Array<{ id: string }>;
};
type Ingredient = { id: string; name: string; unit: string; costPerUnit: string };

function AddItemDialog({
  categories,
  ingredients,
}: {
  categories: Category[];
  ingredients: Ingredient[];
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    categoryId: "",
    description: "",
    price: "",
    preparationTime: 15,
    isAvailable: true,
  });
  const [selectedIngredients, setSelectedIngredients] = useState<
    Array<{ ingredientId: string; quantity: string }>
  >([]);

  const createMutation = useMutation(
    trpc.menu.createItem.mutationOptions({
      onSuccess: () => {
        toast.success("Menu item created");
        qc.invalidateQueries({ queryKey: trpc.menu.listItems.queryKey() });
        setOpen(false);
        setForm({
          name: "",
          categoryId: "",
          description: "",
          price: "",
          preparationTime: 15,
          isAvailable: true,
        });
        setSelectedIngredients([]);
      },
    }),
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger>
        <Button size="sm">
          <Plus className="mr-1 size-3.5" />
          Add Item
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Add Menu Item</DialogTitle>
        </DialogHeader>
        <DialogBody className="space-y-3 pt-0">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1">
              <label className="text-xs font-medium">Name</label>
              <Input
                placeholder="e.g. Butter Chicken"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Category</label>
              <Select
                value={form.categoryId}
                onValueChange={(v) => setForm({ ...form, categoryId: v ?? "" })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select…" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Price (₹)</label>
              <Input
                type="number"
                placeholder="e.g. 280"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Prep Time (min)</label>
              <Input
                type="number"
                value={form.preparationTime}
                onChange={(e) =>
                  setForm({ ...form, preparationTime: parseInt(e.target.value) || 15 })
                }
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Description</label>
            <Textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Ingredients</label>
            <div className="border-border max-h-32 space-y-1 overflow-y-auto rounded-none border p-2">
              {ingredients.map((ing) => {
                const selected = selectedIngredients.find((s) => s.ingredientId === ing.id);
                return (
                  <div key={ing.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={!!selected}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedIngredients([
                            ...selectedIngredients,
                            { ingredientId: ing.id, quantity: "0.1" },
                          ]);
                        } else {
                          setSelectedIngredients(
                            selectedIngredients.filter((s) => s.ingredientId !== ing.id),
                          );
                        }
                      }}
                      className="size-3"
                    />
                    <span className="flex-1 text-xs">{ing.name}</span>
                    {selected && (
                      <Input
                        type="number"
                        className="h-6 w-16 text-xs"
                        value={selected.quantity}
                        onChange={(e) =>
                          setSelectedIngredients(
                            selectedIngredients.map((s) =>
                              s.ingredientId === ing.id ? { ...s, quantity: e.target.value } : s,
                            ),
                          )
                        }
                      />
                    )}
                    {selected && (
                      <span className="text-muted-foreground text-[10px]">{ing.unit}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={!form.name || !form.categoryId || !form.price || createMutation.isPending}
            onClick={() =>
              createMutation.mutate({
                ...form,
                ingredientIds: selectedIngredients,
              })
            }
          >
            {createMutation.isPending ? "Creating…" : "Create Item"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditItemDialog({
  item,
  categories,
  ingredients,
}: {
  item: any;
  categories: Category[];
  ingredients: Ingredient[];
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: item.name,
    categoryId: item.categoryId,
    description: item.description ?? "",
    price: item.price,
    preparationTime: item.preparationTime,
    isAvailable: item.isAvailable,
  });

  const updateMutation = useMutation(
    trpc.menu.updateItem.mutationOptions({
      onSuccess: () => {
        toast.success("Menu item updated");
        qc.invalidateQueries({ queryKey: trpc.menu.listItems.queryKey() });
        setOpen(false);
      },
    }),
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger>
        <Button variant="ghost" size="icon-xs">
          <Pencil className="size-3.5" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Edit: {item.name}</DialogTitle>
        </DialogHeader>
        <DialogBody className="space-y-3 pt-0">
          <div className="space-y-1">
            <label className="text-xs font-medium">Name</label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium">Price</label>
              <Input
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Prep (min)</label>
              <Input
                type="number"
                value={form.preparationTime}
                onChange={(e) =>
                  setForm({ ...form, preparationTime: parseInt(e.target.value) || 15 })
                }
              />
            </div>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={updateMutation.isPending}
            onClick={() => updateMutation.mutate({ id: item.id, ...form })}
          >
            {updateMutation.isPending ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CategoriesTab({ categories }: { categories: Category[] }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const createMutation = useMutation(
    trpc.menu.createCategory.mutationOptions({
      onSuccess: () => {
        toast.success("Category created");
        qc.invalidateQueries({ queryKey: trpc.menu.listCategories.queryKey() });
        setOpen(false);
        setName("");
        setDescription("");
      },
    }),
  );

  const deleteMutation = useMutation(
    trpc.menu.deleteCategory.mutationOptions({
      onSuccess: () => {
        toast.success("Category deleted");
        qc.invalidateQueries({ queryKey: trpc.menu.listCategories.queryKey() });
      },
      onError: (e) => toast.error(e.message),
    }),
  );

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger>
            <Button size="sm">
              <Plus className="mr-1 size-3.5" />
              Add Category
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Add Category</DialogTitle>
            </DialogHeader>
            <DialogBody className="space-y-3 pt-0">
              <div className="space-y-1">
                <label className="text-xs font-medium">Name</label>
                <Input
                  placeholder="e.g. Main Course"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Description</label>
                <Textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </DialogBody>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                disabled={!name || createMutation.isPending}
                onClick={() => createMutation.mutate({ name, description })}
              >
                Create
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {categories.map((cat) => (
          <Card key={cat.id}>
            <CardHeader>
              <div className="flex items-start justify-between gap-2">
                <CardTitle className="text-sm">{cat.name}</CardTitle>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="text-destructive"
                  onClick={() => {
                    if (confirm(`Delete "${cat.name}"?`)) deleteMutation.mutate({ id: cat.id });
                  }}
                >
                  <Trash2 className="size-3" />
                </Button>
              </div>
              <CardDescription>{cat.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground text-xs">{cat.menuItems.length} items</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function IngredientsTab({ ingredients }: { ingredients: Ingredient[] }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", unit: "kg", costPerUnit: "" });

  const createMutation = useMutation(
    trpc.menu.createIngredient.mutationOptions({
      onSuccess: () => {
        toast.success("Ingredient added");
        qc.invalidateQueries({ queryKey: trpc.menu.listIngredients.queryKey() });
        setOpen(false);
        setForm({ name: "", unit: "kg", costPerUnit: "" });
      },
    }),
  );

  const units = ["kg", "g", "L", "ml", "units", "dozen", "pcs"];

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger>
            <Button size="sm">
              <Plus className="mr-1 size-3.5" />
              Add Ingredient
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Add Ingredient</DialogTitle>
            </DialogHeader>
            <DialogBody className="space-y-3 pt-0">
              <div className="space-y-1">
                <label className="text-xs font-medium">Name</label>
                <Input
                  placeholder="e.g. Chicken Breast"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium">Unit</label>
                  <Select
                    value={form.unit}
                    onValueChange={(v) => setForm({ ...form, unit: v ?? "kg" })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {units.map((u) => (
                        <SelectItem key={u} value={u}>
                          {u}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Cost/Unit (₹)</label>
                  <Input
                    type="number"
                    placeholder="e.g. 120"
                    value={form.costPerUnit}
                    onChange={(e) => setForm({ ...form, costPerUnit: e.target.value })}
                  />
                </div>
              </div>
            </DialogBody>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                disabled={!form.name || !form.costPerUnit || createMutation.isPending}
                onClick={() => createMutation.mutate(form)}
              >
                Add
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Unit</TableHead>
                <TableHead>Cost/Unit</TableHead>
                <TableHead>Current Stock</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ingredients.map((ing) => (
                <TableRow key={ing.id}>
                  <TableCell className="font-medium">{ing.name}</TableCell>
                  <TableCell>{ing.unit}</TableCell>
                  <TableCell>₹{ing.costPerUnit}</TableCell>
                  <TableCell>
                    {(ing as any).inventory ? (
                      <span>
                        {(ing as any).inventory.currentStock} {ing.unit}
                      </span>
                    ) : (
                      <Badge variant="outline">No record</Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
