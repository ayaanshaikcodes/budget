"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileSpreadsheet, Loader2, Upload, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useStore } from "@/components/app/store";
import { PageHeader } from "@/components/app/bits";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label, Select } from "@/components/ui/input";
import { Switch } from "@/components/ui/misc";
import { applyMapping, cleanMerchant, detect, readCSV, type Mapping, type ParsedRow } from "@/lib/csv-import";
import { suggestCategory } from "@/lib/finance";
import type { NewTransaction } from "@/lib/types";
import { cn, money, sha256Hex } from "@/lib/utils";

type Row = ParsedRow & { key: string; include: boolean; dup: boolean; categoryId: string | null; merchant: string; hash: string };

export default function ImportPage() {
  const { accounts, categories, transactions, addTransactions } = useStore();
  const router = useRouter();
  const active = accounts.filter((a) => !a.archived);
  const [accountId, setAccountId] = React.useState(active.find((a) => /current/i.test(a.name))?.id ?? active[0]?.id ?? "");
  const [fileName, setFileName] = React.useState("");
  const [raw, setRaw] = React.useState<string[][] | null>(null);
  const [headerIndex, setHeaderIndex] = React.useState(-1);
  const [headers, setHeaders] = React.useState<string[]>([]);
  const [mapping, setMapping] = React.useState<Mapping | null>(null);
  const [rows, setRows] = React.useState<Row[]>([]);
  const [skipped, setSkipped] = React.useState(0);
  const [cleanNames, setCleanNames] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [drag, setDrag] = React.useState(false);

  async function onFile(f: File) {
    if (/\.(xlsx?|numbers|pdf)$/i.test(f.name)) {
      toast.error("Please export the statement as CSV", { description: "In Excel/Numbers: File → Export/Save As → CSV. HSBC internet banking can download transaction history as CSV." });
      return;
    }
    if (f.size > 5_000_000) return void toast.error("File is too large (max 5 MB).");
    const text = await f.text();
    const data = readCSV(text);
    if (data.length < 2) return void toast.error("That file doesn't look like a statement.");
    const d = detect(data);
    setFileName(f.name);
    setRaw(data);
    setHeaderIndex(d.headerIndex);
    setHeaders(d.headers);
    setMapping(d.mapping);
  }

  // rebuild preview whenever mapping/account changes
  React.useEffect(() => {
    if (!raw || !mapping) return;
    let cancelled = false;
    (async () => {
      const { ok, skipped } = applyMapping(raw, headerIndex, mapping);
      const existing = transactions.filter((t) => t.account_id === accountId || t.to_account_id === accountId);
      const out: Row[] = [];
      const seen = new Map<string, number>();
      for (const r of ok) {
        const base = `${accountId}|${r.date}|${r.type}|${r.amount.toFixed(2)}|${r.description.toLowerCase()}`;
        const n = (seen.get(base) ?? 0) + 1; // same-day identical rows stay distinct
        seen.set(base, n);
        const hash = await sha256Hex(base + "|" + n);
        const merchant = cleanNames ? cleanMerchant(r.description) : r.description;
        const dup =
          existing.some((t) => t.import_hash === hash) ||
          existing.some((t) => t.date === r.date && Math.abs(t.amount - r.amount) < 0.005 && (t.type === r.type || t.type === "transfer"));
        const cat = suggestCategory(merchant, r.type, categories, transactions) ?? suggestCategory(r.description, r.type, categories, transactions);
        out.push({ ...r, key: hash, hash, merchant, dup, include: !dup, categoryId: cat?.id ?? null });
      }
      if (!cancelled) {
        setRows(out);
        setSkipped(skipped);
      }
    })();
    return () => { cancelled = true; };
  }, [raw, headerIndex, mapping, accountId, cleanNames, categories, transactions]);

  const selected = rows.filter((r) => r.include);
  const outTotal = selected.filter((r) => r.type === "expense").reduce((s, r) => s + r.amount, 0);
  const inTotal = selected.filter((r) => r.type === "income").reduce((s, r) => s + r.amount, 0);

  async function doImport() {
    if (!selected.length) return;
    setBusy(true);
    const payload: NewTransaction[] = selected.map((r) => ({
      type: r.type,
      amount: r.amount,
      description: r.merchant,
      date: r.date,
      category_id: r.categoryId,
      account_id: accountId,
      to_account_id: null,
      tags: ["imported"],
      notes: r.merchant !== r.description ? r.description : null,
      source: "import",
      import_hash: r.hash,
    }));
    const n = await addTransactions(payload);
    setBusy(false);
    toast.success(`Imported ${n} transaction${n === 1 ? "" : "s"}`);
    router.push("/app/transactions");
  }

  const col = (k: keyof Mapping, label: string, allowNone = false) =>
    mapping && (
      <div className="space-y-1">
        <Label>{label}</Label>
        <Select value={mapping[k] === null ? "" : String(mapping[k])} onChange={(e) => setMapping({ ...mapping, [k]: e.target.value === "" ? null : Number(e.target.value) })} className="h-9 text-sm">
          {allowNone && <option value="">—</option>}
          {headers.map((h, i) => <option key={i} value={i}>{h}</option>)}
        </Select>
      </div>
    );

  return (
    <div className="space-y-6">
      <PageHeader title="Import statement" subtitle="Upload a CSV from HSBC or any bank. Nothing is saved until you review and confirm." />

      <Card>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            <Label>Import into</Label>
            <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              {active.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Select>
          </div>
          <label
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) onFile(f); }}
            className={cn("flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center transition", drag ? "border-accent-2 bg-accent-2/5" : "hover:bg-muted/50")}
          >
            {fileName ? <FileSpreadsheet className="size-8 text-accent-2" /> : <Upload className="size-8 text-muted-foreground" />}
            <p className="font-medium">{fileName || "Choose a CSV file"}</p>
            <p className="text-xs text-muted-foreground">HSBC: Internet Banking → account → Transaction history → Download (CSV)</p>
            <input type="file" accept=".csv,text/csv,.xlsx,.xls" className="sr-only" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
          </label>
        </CardContent>
      </Card>

      {mapping && (
        <Card>
          <CardHeader><CardTitle>Columns we found</CardTitle><span className="text-xs text-muted-foreground">Adjust if anything looks off</span></CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {col("date", "Date")}
            {col("description", "Description")}
            {col("amount", "Amount (signed)", true)}
            {col("debit", "Withdrawals / debit", true)}
            {col("credit", "Deposits / credit", true)}
            <div className="space-y-1">
              <Label>Date format</Label>
              <Select value={mapping.dateOrder} onChange={(e) => setMapping({ ...mapping, dateOrder: e.target.value as Mapping["dateOrder"] })} className="h-9 text-sm">
                <option value="DMY">DD/MM/YYYY</option><option value="MDY">MM/DD/YYYY</option><option value="YMD">YYYY-MM-DD</option>
              </Select>
            </div>
            <label className="col-span-2 flex items-center gap-3 text-sm md:col-span-3">
              <Switch checked={mapping.flipSign} onChange={(v) => setMapping({ ...mapping, flipSign: v })} label="Flip sign" />
              Spending shows as positive numbers (flip signs) — common on credit card exports
            </label>
            <label className="col-span-2 flex items-center gap-3 text-sm md:col-span-3">
              <Switch checked={cleanNames} onChange={setCleanNames} label="Tidy merchant names" />
              Tidy merchant names (strip card numbers, “POS”, “HK” etc.)
            </label>
          </CardContent>
        </Card>
      )}

      {rows.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Review {rows.length} transactions</CardTitle>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setRows(rows.map((r) => ({ ...r, include: true })))}>All</Button>
              <Button variant="ghost" size="sm" onClick={() => setRows(rows.map((r) => ({ ...r, include: !r.dup })))}>Skip duplicates</Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-1 px-3">
            {skipped > 0 && <p className="px-2 pb-2 text-xs text-muted-foreground">{skipped} row(s) skipped (headers, balances or unreadable).</p>}
            {rows.map((r, i) => (
              <div key={r.key} className={cn("flex items-center gap-3 rounded-xl px-2 py-2", !r.include && "opacity-50")}>
                <input type="checkbox" checked={r.include} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, include: e.target.checked } : x)))} className="size-4 shrink-0 accent-[#818cf8]" aria-label="Include" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{r.merchant}</p>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    {r.date}
                    {r.dup && <span className="inline-flex items-center gap-1 rounded bg-warning/15 px-1.5 text-warning"><AlertTriangle className="size-3" /> possible duplicate</span>}
                  </p>
                </div>
                <Select value={r.categoryId ?? ""} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, categoryId: e.target.value || null } : x)))} className="h-8 w-36 shrink-0 rounded-lg px-2 pr-7 text-xs sm:w-44" aria-label="Category">
                  <option value="">Uncategorised</option>
                  {categories.filter((c) => c.type === r.type && !c.archived).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
                <span className={cn("w-20 shrink-0 text-right text-sm tabular", r.type === "income" && "text-success")}>{r.type === "income" ? "+" : "−"}{money(r.amount).replace("HK$", "$")}</span>
              </div>
            ))}
          </CardContent>
          <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+64px)] flex items-center gap-3 border-t bg-card/95 p-4 backdrop-blur md:bottom-0">
            <CheckCircle2 className="size-5 text-success" />
            <p className="flex-1 text-sm"><b>{selected.length}</b> selected · <span className="tabular">−{money(outTotal, { compact: true })} / +{money(inTotal, { compact: true })}</span></p>
            <Button variant="brand" onClick={doImport} disabled={busy || !selected.length}>{busy && <Loader2 className="animate-spin" />}Import</Button>
          </div>
        </Card>
      )}
    </div>
  );
}
