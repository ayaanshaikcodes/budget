"use client";
import * as React from "react";
import { Check, TrainFront, X } from "lucide-react";
import { useStore } from "./store";
import { Button } from "@/components/ui/button";
import { currencySymbol } from "@/lib/utils";

/** Wallet taps that arrived without a fare (Octopus at the gate). Add the amount after the trip. */
export function PendingTaps() {
  const { pendingTaps, resolvePendingTap, dismissPendingTap, profile } = useStore();
  const [values, setValues] = React.useState<Record<string, string>>({});
  const [busy, setBusy] = React.useState<string | null>(null);
  if (!pendingTaps.length) return null;
  const tz = profile?.timezone ?? "Asia/Hong_Kong";
  const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: tz, weekday: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <section id="fares" className="scroll-mt-24 rounded-2xl border border-accent-2/40 bg-accent-2/5 p-4">
      <div className="mb-3 flex items-center gap-2">
        <span className="grid size-8 place-items-center rounded-xl bg-accent-2/15 text-accent-2"><TrainFront className="size-4" /></span>
        <div>
          <p className="text-sm font-semibold">Fares to add · {pendingTaps.length}</p>
          <p className="text-xs text-muted-foreground">Check the fare in Wallet after your trip and enter it here.</p>
        </div>
      </div>
      <div className="space-y-2">
        {pendingTaps.map((t) => {
          const v = values[t.id] ?? "";
          const n = Number(v.replace(/,/g, ""));
          const save = async () => {
            if (!(n > 0)) return;
            setBusy(t.id);
            await resolvePendingTap(t.id, n);
            setBusy(null);
          };
          return (
            <div key={t.id} className="flex items-center gap-2 rounded-xl bg-card p-2 pl-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{t.card || t.merchant || "Wallet tap"}</p>
                <p className="text-xs text-muted-foreground">{when(t.tapped_at)}{t.taps > 1 ? " · tap in & out" : ""}</p>
              </div>
              <div className="relative w-24">
                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{currencySymbol()}</span>
                <input
                  inputMode="decimal"
                  placeholder="0.00"
                  value={v}
                  onChange={(e) => setValues({ ...values, [t.id]: e.target.value.replace(/[^0-9.,]/g, "") })}
                  onKeyDown={(e) => e.key === "Enter" && save()}
                  className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-2 text-right text-base tabular outline-none focus:border-ring"
                  aria-label="Fare"
                />
              </div>
              <Button size="icon" variant="brand" className="size-9" disabled={!(n > 0) || busy === t.id} onClick={save} aria-label="Save fare"><Check /></Button>
              <Button size="icon" variant="ghost" className="size-9 text-muted-foreground" onClick={() => dismissPendingTap(t.id)} aria-label="Dismiss"><X /></Button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
