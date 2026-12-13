"use client";
import * as React from "react";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Zap } from "lucide-react";
import { useStore } from "./store";
import { CatIcon } from "./cat-icon";
import type { Transaction } from "@/lib/types";
import { cn, money, prettyDate } from "@/lib/utils";

export function useIsDark() {
  const [dark, setDark] = React.useState(false);
  React.useEffect(() => {
    const el = document.documentElement;
    const on = () => setDark(el.classList.contains("dark"));
    on();
    const mo = new MutationObserver(on);
    mo.observe(el, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, []);
  return dark;
}

/** Validated two-series colours (see dataviz validator): income / expense. */
export function useSeries() {
  const dark = useIsDark();
  return {
    income: "#0d9488",
    expense: dark ? "#818cf8" : "#6366f1",
    grid: dark ? "#1f1f29" : "#ececf1",
    axis: dark ? "#8b8b99" : "#6b6b78",
    pace: dark ? "#4b4b5a" : "#c4c4cf",
    surface: dark ? "#111118" : "#ffffff",
  };
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function TxRow({ t, showDate = false, hideCategory = false }: { t: Transaction; showDate?: boolean; hideCategory?: boolean }) {
  const { categories, accounts, openComposer } = useStore();
  const cat = categories.find((c) => c.id === t.category_id);
  const acc = accounts.find((a) => a.id === t.account_id);
  const to = accounts.find((a) => a.id === t.to_account_id);
  const sign = t.type === "income" ? 1 : t.type === "expense" ? -1 : 0;
  return (
    <button onClick={() => openComposer({ editing: t })} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-muted/60 active:bg-muted">
      {t.type === "transfer" ? (
        <CatIcon icon="transfer" color="#94a3b8" />
      ) : cat ? (
        <CatIcon icon={cat.icon} color={cat.color} />
      ) : (
        <CatIcon icon="circle-help" color="#94a3b8" />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium leading-tight">
          {t.description || (t.type === "transfer" ? "Transfer" : cat?.name ?? "Uncategorised")}
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
          {t.type === "transfer" ? (
            <>{acc?.name} <ArrowLeftRight className="size-3" /> {to?.name}</>
          ) : (
            <>
              {hideCategory ? acc?.name : `${cat?.name ?? "Uncategorised"} · ${acc?.name}`}
            </>
          )}
          {showDate && <> · {prettyDate(t.date)}</>}
          {t.source === "shortcut" && <Zap className="size-3 text-accent-2" aria-label="Logged automatically" />}
          {t.tags?.slice(0, 2).map((tag) => <span key={tag} className="rounded bg-muted px-1">#{tag}</span>)}
        </p>
      </div>
      <span className={cn("shrink-0 text-[15px] font-medium tabular", sign > 0 && "text-success", sign === 0 && "text-muted-foreground")}>
        {sign > 0 ? "+" : sign < 0 ? "−" : ""}
        {money(t.amount, { short: true })}
      </span>
    </button>
  );
}

export function TxGroups({ txs }: { txs: Transaction[] }) {
  const groups = React.useMemo(() => {
    const m = new Map<string, Transaction[]>();
    for (const t of txs) {
      if (!m.has(t.date)) m.set(t.date, []);
      m.get(t.date)!.push(t);
    }
    return [...m.entries()];
  }, [txs]);
  return (
    <div className="space-y-4">
      {groups.map(([date, items]) => {
        const out = items.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
        return (
          <section key={date} style={{ contentVisibility: "auto", containIntrinsicSize: `auto ${44 + items.length * 58}px` }}>
            <div className="flex items-center justify-between px-2 pb-1 text-xs font-medium text-muted-foreground">
              <span>{prettyDate(date)}</span>
              {out > 0 && <span className="tabular">−{money(out, { short: true })}</span>}
            </div>
            <div className="rounded-2xl border bg-card p-1">{items.map((t) => <TxRow key={t.id} t={t} />)}</div>
          </section>
        );
      })}
    </div>
  );
}

export function Delta({ now, prev, invert = false }: { now: number; prev: number; invert?: boolean }) {
  if (!prev) return null;
  const pct = ((now - prev) / Math.abs(prev)) * 100;
  if (!isFinite(pct) || Math.abs(pct) < 0.5) return <span className="text-xs text-muted-foreground">same as last</span>;
  const up = pct > 0;
  const good = invert ? !up : up;
  const I = up ? ArrowUpRight : ArrowDownLeft;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-medium", good ? "text-success" : "text-danger")}>
      <I className="size-3.5" />
      {Math.abs(pct).toFixed(0)}%
    </span>
  );
}
