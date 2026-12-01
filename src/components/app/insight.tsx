"use client";
import { AlertTriangle, CircleAlert, Lightbulb, PartyPopper } from "lucide-react";
import type { Insight } from "@/lib/finance";
import { cn } from "@/lib/utils";

export function InsightCard({ i }: { i: Insight }) {
  const I = i.tone === "danger" ? CircleAlert : i.tone === "warn" ? AlertTriangle : i.tone === "good" ? PartyPopper : Lightbulb;
  return (
    <div
      className={cn(
        "flex gap-3 rounded-2xl border p-4",
        i.tone === "danger" && "border-danger/30 bg-danger/5",
        i.tone === "warn" && "border-warning/30 bg-warning/5",
        i.tone === "good" && "border-success/30 bg-success/5",
        i.tone === "info" && "bg-card",
      )}
    >
      <I className={cn("mt-0.5 size-5 shrink-0", i.tone === "danger" ? "text-danger" : i.tone === "warn" ? "text-warning" : i.tone === "good" ? "text-success" : "text-accent-2")} />
      <div className="min-w-0">
        <p className="text-sm font-medium">{i.title}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{i.body}</p>
      </div>
    </div>
  );
}

