"use client";
import { Eye, EyeOff } from "lucide-react";
import { useStore } from "./store";
import { cn } from "@/lib/utils";

export function HideAmountsButton({ className }: { className?: string }) {
  const { hideAmounts, toggleHideAmounts } = useStore();
  const label = hideAmounts ? "Show amounts" : "Hide amounts";
  return (
    <button
      type="button"
      onClick={toggleHideAmounts}
      aria-pressed={hideAmounts}
      aria-label={label}
      title={label}
      className={cn("grid size-8 place-items-center rounded-full transition hover:bg-muted hover:text-foreground", hideAmounts ? "text-accent-2" : "text-muted-foreground", className)}
    >
      {hideAmounts ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
    </button>
  );
}
