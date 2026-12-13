"use client";
import * as React from "react";
import Link from "next/link";
import { Download, Search, Upload, X, ListX } from "lucide-react";
import { useStore } from "@/components/app/store";
import { PageHeader, TxGroups } from "@/components/app/bits";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Chip, Empty } from "@/components/ui/misc";
import { download, toCSV } from "@/lib/export";
import { money, monthKey, monthLabel, today } from "@/lib/utils";

export default function TransactionsPage() {
  const { transactions, categories, accounts } = useStore();
  const [q, setQ] = React.useState("");
  const [type, setType] = React.useState<"all" | "expense" | "income" | "transfer">("all");
  // page only mounts in the browser (the shell waits for data), so reading the URL here is safe
  const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const [cat, setCat] = React.useState(() => params?.get("cat") ?? "");
  const [acc, setAcc] = React.useState("");
  const [month, setMonth] = React.useState(() => params?.get("month") ?? "");
  const [limit, setLimit] = React.useState(80);

  const months = React.useMemo(() => [...new Set([monthKey(today()), ...transactions.map((t) => monthKey(t.date))])].sort().reverse(), [transactions]);

  const filtered = React.useMemo(() => {
    const needle = q.trim().toLowerCase();
    return transactions.filter((t) => {
      if (type !== "all" && t.type !== type) return false;
      if (cat && (cat === "uncategorised" ? t.category_id !== null : t.category_id !== cat)) return false;
      if (acc && t.account_id !== acc && t.to_account_id !== acc) return false;
      if (month && monthKey(t.date) !== month) return false;
      if (needle && !(`${t.description} ${t.notes ?? ""} ${(t.tags ?? []).join(" ")}`.toLowerCase().includes(needle))) return false;
      return true;
    });
  }, [transactions, q, type, cat, acc, month]);

  const spent = filtered.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  const earned = filtered.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const anyFilter = q || type !== "all" || cat || acc || month;

  return (
    <div>
      <PageHeader title="Activity" subtitle={`${filtered.length} transactions · ${money(spent, { compact: true })} out · ${money(earned, { compact: true })} in`}>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm"><Link href="/app/import"><Upload /> Import</Link></Button>
          <Button variant="outline" size="sm" onClick={() => download(`budget-${today()}.csv`, toCSV(filtered, accounts, categories))}><Download /> Export</Button>
        </div>
      </PageHeader>

      <div className="sticky top-[calc(env(safe-area-inset-top)+56px)] z-20 -mx-4 space-y-2 bg-background/90 px-4 pb-3 backdrop-blur md:top-0 md:mx-0 md:px-0">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search merchant, notes, #tags" className="pl-10" />
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {(["all", "expense", "income", "transfer"] as const).map((t) => (
            <Chip key={t} active={type === t} onClick={() => setType(t)} className="capitalize">{t === "all" ? "All" : t}</Chip>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Select value={month} onChange={(e) => setMonth(e.target.value)} className="col-span-2 h-9 truncate pl-3 pr-8 text-sm sm:col-span-1" aria-label="Month">
            <option value="">All time</option>
            {months.map((m) => <option key={m} value={m}>{monthLabel(m, true)}</option>)}
          </Select>
          <Select value={cat} onChange={(e) => setCat(e.target.value)} className="h-9 truncate pl-3 pr-8 text-sm" aria-label="Category">
            <option value="">All categories</option>
            {cat === "uncategorised" && <option value="uncategorised">Uncategorised</option>}
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}{c.type === "income" ? " (in)" : ""}</option>)}
          </Select>
          <Select value={acc} onChange={(e) => setAcc(e.target.value)} className="h-9 truncate pl-3 pr-8 text-sm" aria-label="Account">
            <option value="">All accounts</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
        </div>
        {anyFilter && (
          <button onClick={() => { setQ(""); setType("all"); setCat(""); setAcc(""); setMonth(""); }} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"><X className="size-3" /> Clear filters</button>
        )}
      </div>

      {filtered.length === 0 ? (
        <Empty title={anyFilter ? "No matches" : "No transactions yet"} icon={<ListX className="size-5" />}>
          {anyFilter ? "Try a different filter." : "Tap the glowing + or import a bank statement."}
        </Empty>
      ) : (
        <>
          <TxGroups txs={filtered.slice(0, limit)} />
          {filtered.length > limit && (
            <Button variant="outline" className="mt-4 w-full" onClick={() => setLimit(limit + 120)}>Show more</Button>
          )}
        </>
      )}
    </div>
  );
}
