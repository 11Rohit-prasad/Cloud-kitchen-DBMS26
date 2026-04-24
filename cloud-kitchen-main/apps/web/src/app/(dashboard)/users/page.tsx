"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Shield, ShieldOff, UserCog, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@cloud-kitchen/ui/components/badge";
import { Button } from "@cloud-kitchen/ui/components/button";
import { Card, CardContent } from "@cloud-kitchen/ui/components/card";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@cloud-kitchen/ui/components/dialog";
import { Input } from "@cloud-kitchen/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cloud-kitchen/ui/components/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@cloud-kitchen/ui/components/table";

import Topbar from "@/components/topbar";
import { trpc } from "@/utils/trpc";

type UserRole = "admin" | "kitchen_staff" | "inventory_manager" | "delivery_staff";

const ROLES: UserRole[] = ["admin", "kitchen_staff", "inventory_manager", "delivery_staff"];

const ROLE_LABEL: Record<UserRole, string> = {
  admin: "Admin",
  kitchen_staff: "Kitchen Staff",
  inventory_manager: "Inventory Manager",
  delivery_staff: "Delivery Staff",
};

const ROLE_BADGE: Record<
  UserRole,
  "default" | "secondary" | "success" | "warning" | "info" | "destructive"
> = {
  admin: "default",
  kitchen_staff: "warning",
  inventory_manager: "info",
  delivery_staff: "success",
};

// ── Page ─────────────────────────────────────────────────────────────────────

export default function UsersPage() {
  const qc = useQueryClient();
  const { data: users = [], isLoading } = useQuery(trpc.users.list.queryOptions());

  const roleCount = (r: UserRole) => users.filter((u) => u.role === r).length;

  return (
    <div className="flex flex-col overflow-hidden">
      <Topbar title="Staff Management" />
      <main className="flex-1 space-y-5 overflow-y-auto p-5">
        {/* Stats */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <Card>
            <CardContent className="pt-4">
              <p className="text-muted-foreground text-xs">Total Staff</p>
              <p className="mt-1 text-2xl font-bold">{users.length}</p>
            </CardContent>
          </Card>
          {ROLES.map((r) => (
            <Card key={r}>
              <CardContent className="pt-4">
                <p className="text-muted-foreground text-xs">{ROLE_LABEL[r]}</p>
                <p className="mt-1 text-2xl font-bold">{roleCount(r)}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Toolbar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="text-muted-foreground size-4" />
            <h2 className="text-sm font-semibold">All Staff Members</h2>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => qc.invalidateQueries({ queryKey: trpc.users.list.queryKey() })}
            >
              <RefreshCw className="mr-1 size-3.5" />
              Refresh
            </Button>
            <AddStaffDialog />
          </div>
        </div>

        {/* Table */}
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-muted-foreground py-10 text-center">
                      Loading…
                    </TableCell>
                  </TableRow>
                ) : users.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-muted-foreground py-10 text-center">
                      No staff members found
                    </TableCell>
                  </TableRow>
                ) : (
                  users.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell className="font-medium">{u.name}</TableCell>
                      <TableCell className="text-muted-foreground text-xs">{u.email}</TableCell>
                      <TableCell>
                        <Badge variant={ROLE_BADGE[u.role as UserRole] ?? "secondary"}>
                          {ROLE_LABEL[u.role as UserRole] ?? u.role}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {u.banned ? (
                          <Badge variant="destructive">Banned</Badge>
                        ) : (
                          <Badge variant="success">Active</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-xs">
                        {new Date(u.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <ChangeRoleDialog userId={u.id} currentRole={u.role as UserRole} />
                          <BanDialog userId={u.id} name={u.name} isBanned={u.banned ?? false} />
                        </div>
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

// ── Add Staff Dialog ──────────────────────────────────────────────────────────

function AddStaffDialog() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "kitchen_staff" as UserRole,
  });

  const createMutation = useMutation(
    trpc.users.create.mutationOptions({
      onSuccess: () => {
        toast.success("Staff member created successfully");
        qc.invalidateQueries({ queryKey: trpc.users.list.queryKey() });
        setOpen(false);
        setForm({ name: "", email: "", password: "", role: "kitchen_staff" });
      },
      onError: (e) => toast.error(e.message),
    }),
  );

  const canSubmit =
    form.name.trim().length > 0 &&
    form.email.includes("@") &&
    form.password.length >= 8 &&
    !createMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger>
        <Button size="sm">
          <UserPlus className="mr-1 size-3.5" />
          Add Staff
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Add Staff Member</DialogTitle>
        </DialogHeader>
        <DialogBody className="space-y-3 pt-0">
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Full Name</label>
            <Input
              placeholder="e.g. Ravi Kumar"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Email Address</label>
            <Input
              type="email"
              placeholder="e.g. ravi@cloudkitchen.in"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Temporary Password</label>
            <Input
              type="password"
              placeholder="Min. 8 characters"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Role</label>
            <Select
              value={form.role}
              onValueChange={(v) => setForm({ ...form, role: v as UserRole })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="kitchen_staff">Kitchen Staff</SelectItem>
                <SelectItem value="inventory_manager">Inventory Manager</SelectItem>
                <SelectItem value="delivery_staff">Delivery Staff</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button size="sm" disabled={!canSubmit} onClick={() => createMutation.mutate(form)}>
            {createMutation.isPending ? "Creating…" : "Create Staff"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Change Role Dialog ────────────────────────────────────────────────────────

function ChangeRoleDialog({ userId, currentRole }: { userId: string; currentRole: UserRole }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<UserRole>(currentRole);

  const updateMutation = useMutation(
    trpc.users.updateRole.mutationOptions({
      onSuccess: () => {
        toast.success("Role updated");
        qc.invalidateQueries({ queryKey: trpc.users.list.queryKey() });
        setOpen(false);
      },
      onError: (e) => toast.error(e.message),
    }),
  );

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) setRole(currentRole);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger>
        <Button variant="outline" size="icon-xs" title="Change role">
          <UserCog className="size-3.5" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xs">
        <DialogHeader>
          <DialogTitle>Change Role</DialogTitle>
        </DialogHeader>
        <DialogBody className="pt-0">
          <Select value={role} onValueChange={(v) => setRole(v as UserRole)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="kitchen_staff">Kitchen Staff</SelectItem>
              <SelectItem value="inventory_manager">Inventory Manager</SelectItem>
              <SelectItem value="delivery_staff">Delivery Staff</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
            </SelectContent>
          </Select>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => handleOpenChange(false)}>
            Cancel
          </Button>
          <Button
            size="sm"
            disabled={role === currentRole || updateMutation.isPending}
            onClick={() => updateMutation.mutate({ userId, role })}
          >
            {updateMutation.isPending ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Ban / Unban Dialog ────────────────────────────────────────────────────────

function BanDialog({
  userId,
  name,
  isBanned,
}: {
  userId: string;
  name: string;
  isBanned: boolean;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");

  const toggleMutation = useMutation(
    trpc.users.toggleBan.mutationOptions({
      onSuccess: () => {
        toast.success(isBanned ? `${name} has been unbanned` : `${name} has been banned`);
        qc.invalidateQueries({ queryKey: trpc.users.list.queryKey() });
        setOpen(false);
        setReason("");
      },
      onError: (e) => toast.error(e.message),
    }),
  );

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) setReason("");
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger>
        <Button variant="outline" size="icon-xs" title={isBanned ? "Unban user" : "Ban user"}>
          {isBanned ? (
            <Shield className="size-3.5 text-green-600" />
          ) : (
            <ShieldOff className="size-3.5 text-red-500" />
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xs">
        <DialogHeader>
          <DialogTitle>
            {isBanned ? "Unban" : "Ban"} {name}
          </DialogTitle>
        </DialogHeader>
        <DialogBody className="space-y-3 pt-0">
          {isBanned ? (
            <p className="text-muted-foreground text-xs">
              This will restore {name}&apos;s access to the system.
            </p>
          ) : (
            <>
              <p className="text-muted-foreground text-xs">
                {name} will no longer be able to sign in. Any active sessions will expire naturally.
              </p>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Reason (optional)</label>
                <Input
                  placeholder="e.g. Contract ended"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>
            </>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => handleOpenChange(false)}>
            Cancel
          </Button>
          <Button
            size="sm"
            variant={isBanned ? "default" : "destructive"}
            disabled={toggleMutation.isPending}
            onClick={() =>
              toggleMutation.mutate({
                userId,
                banned: !isBanned,
                banReason: reason || undefined,
              })
            }
          >
            {toggleMutation.isPending ? "Saving…" : isBanned ? "Unban User" : "Ban User"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
