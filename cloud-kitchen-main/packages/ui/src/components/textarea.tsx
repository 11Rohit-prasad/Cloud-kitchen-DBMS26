import { cn } from "@cloud-kitchen/ui/lib/utils";
import * as React from "react";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "border-input bg-background placeholder:text-muted-foreground hover:bg-muted/30 focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive flex min-h-[80px] w-full rounded-none border px-3 py-2 text-xs shadow-none transition-colors outline-none focus-visible:ring-1 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
