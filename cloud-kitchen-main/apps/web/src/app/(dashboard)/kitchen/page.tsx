"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { trpc } from "@/utils/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@cloud-kitchen/ui/components/card";
import { Badge } from "@cloud-kitchen/ui/components/badge";
import { Button } from "@cloud-kitchen/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cloud-kitchen/ui/components/select";
import { ChefHat, Clock, CheckCircle2, PlayCircle, RefreshCw, Flame } from "lucide-react";
import { toast } from "sonner";
import Topbar from "@/components/topbar";

const PRIORITY_BADGE: Record<
  string,
  "default" | "secondary" | "success" | "warning" | "info" | "destructive"
> = {
  low: "secondary",
  normal: "info",
  high: "warning",
  urgent: "destructive",
};

const STATUS_COLORS: Record<string, string> = {
  queued: "border-amber-200 bg-amber-50 dark:bg-amber-950 dark:border-amber-800",
  in_progress: "border-blue-200 bg-blue-50 dark:bg-blue-950 dark:border-blue-800",
  completed: "border-green-200 bg-green-50 dark:bg-green-950 dark:border-green-800",
  cancelled: "border-muted bg-muted",
};

export default function KitchenPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<"queued" | "in_progress" | "">("");

  const { data: tasks = [], isLoading } = useQuery(
    trpc.kitchen.listTasks.queryOptions(statusFilter ? { status: statusFilter } : undefined),
  );
  const { data: summary } = useQuery(trpc.kitchen.queueSummary.queryOptions());

  const startTask = useMutation(
    trpc.kitchen.startTask.mutationOptions({
      onSuccess: () => {
        toast.success("Task started — order status updated to 'Preparing'");
        qc.invalidateQueries({ queryKey: trpc.kitchen.listTasks.queryKey() });
        qc.invalidateQueries({ queryKey: trpc.kitchen.queueSummary.queryKey() });
      },
      onError: (e) => toast.error(e.message),
    }),
  );

  const completeTask = useMutation(
    trpc.kitchen.completeTask.mutationOptions({
      onSuccess: () => {
        toast.success("Task completed! Order is ready.");
        qc.invalidateQueries({ queryKey: trpc.kitchen.listTasks.queryKey() });
        qc.invalidateQueries({ queryKey: trpc.kitchen.queueSummary.queryKey() });
      },
      onError: (e) => toast.error(e.message),
    }),
  );

  const updatePriority = useMutation(
    trpc.kitchen.updatePriority.mutationOptions({
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: trpc.kitchen.listTasks.queryKey() });
      },
    }),
  );

  const grouped = {
    queued: tasks.filter((t) => t.status === "queued"),
    in_progress: tasks.filter((t) => t.status === "in_progress"),
    completed: tasks.filter((t) => t.status === "completed"),
  };

  const display = statusFilter
    ? tasks
    : [...grouped.queued, ...grouped.in_progress, ...grouped.completed];

  return (
    <div className="flex flex-col overflow-hidden">
      <Topbar title="Kitchen Queue" />
      <main className="flex-1 space-y-5 overflow-y-auto p-5">
        {/* Summary */}
        <div className="grid grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center gap-2">
                <Clock className="size-4 text-amber-500" />
                <div>
                  <p className="text-muted-foreground text-xs">Queued</p>
                  <p className="text-xl font-bold text-amber-600">
                    {summary?.queued ?? grouped.queued.length}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center gap-2">
                <Flame className="size-4 text-blue-500" />
                <div>
                  <p className="text-muted-foreground text-xs">In Progress</p>
                  <p className="text-xl font-bold text-blue-600">
                    {summary?.inProgress ?? grouped.in_progress.length}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="size-4 text-green-500" />
                <div>
                  <p className="text-muted-foreground text-xs">Done Today</p>
                  <p className="text-xl font-bold text-green-600">{grouped.completed.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3">
          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter((v ?? "") as typeof statusFilter)}
          >
            <SelectTrigger className="w-40">
              <SelectValue placeholder="All tasks" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Tasks</SelectItem>
              <SelectItem value="queued">Queued</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              qc.invalidateQueries({ queryKey: trpc.kitchen.listTasks.queryKey() });
              qc.invalidateQueries({ queryKey: trpc.kitchen.queueSummary.queryKey() });
            }}
          >
            <RefreshCw className="mr-1 size-3.5" />
            Refresh
          </Button>
        </div>

        {/* Task Cards */}
        {isLoading ? (
          <p className="text-muted-foreground text-sm">Loading tasks…</p>
        ) : display.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <ChefHat className="text-muted-foreground mx-auto mb-2 size-8" />
              <p className="text-muted-foreground text-sm">No tasks in queue</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {display.map((task) => (
              <div
                key={task.id}
                className={`space-y-3 rounded-none border p-4 ${STATUS_COLORS[task.status] ?? ""}`}
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-muted-foreground font-mono text-xs">
                      #{task.order.id.slice(0, 8)}
                    </p>
                    <p className="text-sm font-semibold">{task.order.customer.name}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge variant={PRIORITY_BADGE[task.priority]}>{task.priority}</Badge>
                    <span className="text-muted-foreground text-[10px] capitalize">
                      {task.order.orderType.replace(/_/g, " ")}
                    </span>
                  </div>
                </div>

                {/* Items */}
                <div className="space-y-0.5">
                  {task.order.items.map((item) => (
                    <p key={item.id} className="text-xs">
                      <span className="font-medium">{item.quantity}×</span> {item.menuItem.name}
                      {item.notes && <span className="text-muted-foreground"> ({item.notes})</span>}
                    </p>
                  ))}
                </div>

                {/* Time */}
                <div className="text-muted-foreground flex items-center gap-1 text-[10px]">
                  <Clock className="size-3" />
                  {task.startedAt
                    ? `Started ${new Date(task.startedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`
                    : `Queued ${new Date(task.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`}
                  {task.assignedTo && <span className="ml-auto">Chef: {task.assignedTo.name}</span>}
                </div>

                {/* Priority Selector */}
                {task.status !== "completed" && task.status !== "cancelled" && (
                  <Select
                    value={task.priority}
                    onValueChange={(v) =>
                      updatePriority.mutate({
                        taskId: task.id,
                        priority: v as "low" | "normal" | "high" | "urgent",
                      })
                    }
                  >
                    <SelectTrigger className="h-6 text-[10px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="normal">Normal</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="urgent">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                )}

                {/* Actions */}
                <div className="flex gap-2">
                  {task.status === "queued" && (
                    <Button
                      size="sm"
                      className="flex-1"
                      onClick={() => startTask.mutate({ taskId: task.id })}
                      disabled={startTask.isPending}
                    >
                      <PlayCircle className="mr-1 size-3.5" />
                      Start Cooking
                    </Button>
                  )}
                  {task.status === "in_progress" && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="flex-1"
                      onClick={() => completeTask.mutate({ taskId: task.id })}
                      disabled={completeTask.isPending}
                    >
                      <CheckCircle2 className="mr-1 size-3.5" />
                      Mark Done
                    </Button>
                  )}
                  {task.status === "completed" && (
                    <p className="flex items-center gap-1 text-xs font-medium text-green-600">
                      <CheckCircle2 className="size-3.5" />
                      Completed{" "}
                      {task.completedAt &&
                        new Date(task.completedAt).toLocaleTimeString("en-IN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
