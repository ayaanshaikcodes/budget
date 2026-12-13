"use client";
import * as React from "react";
import { ArrowRight, CalendarDays, ChevronDown, Copy, Loader2, Sparkles, Trash2, X } from "lucide-react";
import { useStore } from "./store";
import { CatIcon } from "./cat-icon";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Chip, Segmented } from "@/components/ui/misc";
import { frequent, suggestCategory } from "@/lib/finance";
import type { NewTransaction, Transaction, TxType } from "@/lib/types";
import { addDays, cn, currencySymbol, money, today as getToday } from "@/lib/utils";

const LAST_ACC = "budget:lastAccount";

export function Composer() {
  const { composer, closeComposer } = useStore();
  return (
    <Sheet
      open={composer.open}
      onOpenChange={(o) => !o && closeComposer()}
      title={composer.editing ? "Edit transaction" : "New transaction"}
    >
      {composer.open && <ComposerForm key={(composer.editing?.id ?? "new") + JSON.stringify(composer.prefill ?? {})} />}
    </Sheet>
  );
}

function ComposerForm() {
  const { composer, closeComposer, accounts, categories, transactions, addTransaction, updateTransaction, deleteTransaction, openComposer } = useStore();
  const editing = composer.editing;
  const seed: Partial<NewTransaction> = editing ?? composer.prefill ?? {};

  const activeAccounts = accounts.filter((a) => !a.archived);
  const lastAcc = typeof window !== "undefined" ? localStorage.getItem(LAST_ACC) : null;
  const defaultAccount =
    seed.account_id ?? (activeAccounts.find((a) => a.id === lastAcc) ?? activeAccounts[0])?.id ?? "";

  const [type, setType] = React.useState<TxType>(seed.type ?? "expense");
  const [amount, setAmount] = React.useState(seed.amount ? String(seed.amount) : "");
  const [description, setDescription] = React.useState(seed.description ?? "");
  const [categoryId, setCategoryId] = React.useState<string | null>(seed.category_id ?? null);
  const [catTouched, setCatTouched] = React.useState(!!seed.category_id);
  const [accountId, setAccountId] = React.useState(defaultAccount);
  const [toAccountId, setToAccountId] = React.useState<string | null>(seed.to_account_id ?? null);
  const [date, setDate] = React.useState(seed.date ?? getToday());
  const [tags, setTags] = React.useState<string[]>(seed.tags ?? []);
  const [tagDraft, setTagDraft] = React.useState("");
  const [notes, setNotes] = React.useState(seed.notes ?? "");
  const [more, setMore] = React.useState(!!(seed.notes || seed.tags?.length));
  const [busy, setBusy] = React.useState(false);
  const amountRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!editing) setTimeout(() => amountRef.current?.focus(), 250);
  }, [editing]);

  const typeCats = categories.filter((c) => c.type === (type === "income" ? "income" : "expense") && !c.archived);
  const freqCatIds = frequent(transactions.filter((t) => t.type === type).map((t) => t.category_id), 6);
  const orderedCats = [...typeCats].sort((a, b) => {
    const ia = freqCatIds.indexOf(a.id), ib = freqCatIds.indexOf(b.id);
    return (ia === -1 ? 99 + a.sort : ia) - (ib === -1 ? 99 + b.sort : ib);
  });
  const freqAccIds = frequent(transactions.map((t) => t.account_id), 8);
  const orderedAccounts = [...activeAccounts].sort((a, b) => {
    const ia = freqAccIds.indexOf(a.id), ib = freqAccIds.indexOf(b.id);
    return (ia === -1 ? 99 + a.sort : ia) - (ib === -1 ? 99 + b.sort : ib);
  });

  // suggestion from description (used until the user picks a category themselves)
  const suggestion = type !== "transfer" ? suggestCategory(description, type, categories, transactions) : null;
  const chosen = catTouched ? categoryId : (suggestion?.id ?? (categoryId && typeCats.some((c) => c.id === categoryId) ? categoryId : null));
  const effectiveCategory = type === "transfer" ? null : chosen && typeCats.some((c) => c.id === chosen) ? chosen : null;

  function changeType(t: TxType) {
    setType(t);
    if (t !== type) {
      setCatTouched(false);
      setCategoryId(null);
    }
  }

  // recent unique transactions to repeat
  const recents = React.useMemo(() => {
    const seen = new Set<string>();
    const out: Transaction[] = [];
    for (const t of transactions) {
      if (t.type !== type || !t.description) continue;
      const k = t.description.toLowerCase() + "|" + t.amount;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(t);
      if (out.length >= 8) break;
    }
    return out;
  }, [transactions, type]);

  const merchants = React.useMemo(() => [...new Set(transactions.map((t) => t.description).filter(Boolean))].slice(0, 60), [transactions]);

  function applyRecent(t: Transaction) {
    setAmount(String(t.amount));
    setDescription(t.description);
    setCategoryId(t.category_id);
    setCatTouched(true);
    setAccountId(t.account_id);
    setToAccountId(t.to_account_id);
    setTags(t.tags ?? []);
  }

  function onDescriptionChange(v: string) {
    setDescription(v);
    // picking a known merchant fills its usual account too
    const hit = transactions.find((t) => t.description.toLowerCase() === v.trim().toLowerCase() && t.type === type);
    if (hit && !editing) setAccountId(hit.account_id);
  }

  function addTag() {
    const t = tagDraft.trim().replace(/^#/, "");
    if (t && !tags.includes(t)) setTags([...tags, t]);
    setTagDraft("");
  }

  const amt = Number(amount.replace(/,/g, ""));
  const valid = amt > 0 && accountId && (type !== "transfer" || (toAccountId && toAccountId !== accountId));

  async function save(again = false) {
    if (!valid || busy) return;
    setBusy(true);
    const payload: NewTransaction = {
      type,
      amount: Math.round(amt * 100) / 100,
      description: description.trim(),
      date,
      category_id: effectiveCategory,
      account_id: accountId,
      to_account_id: type === "transfer" ? toAccountId : null,
      tags: tagDraft.trim() ? [...tags, tagDraft.trim()] : tags,
      notes: notes.trim() || null,
    };
    try { localStorage.setItem(LAST_ACC, accountId); } catch {}
    if (editing) {
      const ok = await updateTransaction(editing.id, payload);
      setBusy(false);
      if (ok) closeComposer();
      return;
    }
    const row = await addTransaction(payload);
    setBusy(false);
    if (!row) return;
    if (again) {
      setAmount("");
      setDescription("");
      setCategoryId(null);
      setCatTouched(false);
      setNotes("");
      setTags([]);
      amountRef.current?.focus();
    } else closeComposer();
  }

  const today = getToday();
  const yesterday = addDays(today, -1);

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <Segmented
        className="w-full"
        value={type}
        onChange={changeType}
        options={[
          { value: "expense", label: "Expense" },
          { value: "income", label: "Income" },
          { value: "transfer", label: "Transfer" },
        ]}
      />

      {/* Amount */}
      <div className="flex items-baseline justify-center gap-1 py-2">
        <span className="text-2xl font-medium text-muted-foreground">{currencySymbol()}</span>
        <input
          ref={amountRef}
          inputMode="decimal"
          enterKeyHint="next"
          placeholder="0"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,]/g, ""))}
          className={cn(
            "min-w-[1.5ch] max-w-[260px] bg-transparent text-left text-5xl font-semibold tracking-tight outline-none tabular placeholder:text-muted-foreground/40",
            type === "income" && "text-success",
          )}
          aria-label="Amount"
          style={{ width: `${Math.max(1, amount.length) + 0.6}ch` }}
        />
      </div>

      {recents.length > 0 && !editing && (
        <div>
          <Label>Repeat recent</Label>
          <div className="no-scrollbar -mx-5 mt-2 flex gap-2 overflow-x-auto px-5">
            {recents.map((t) => {
              const c = categories.find((c) => c.id === t.category_id);
              return (
                <Chip key={t.id} onClick={() => applyRecent(t)} className="pl-1.5">
                  {c ? <CatIcon icon={c.icon} color={c.color} size="sm" className="size-5 rounded-md [&_svg]:size-3" /> : null}
                  <span className="max-w-[120px] truncate">{t.description}</span>
                  <span className="text-muted-foreground tabular">{money(t.amount, { compact: true, short: true })}</span>
                </Chip>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="desc">{type === "income" ? "From" : type === "transfer" ? "Note" : "Merchant / description"}</Label>
        <Input id="desc" list="merchants" value={description} onChange={(e) => onDescriptionChange(e.target.value)} placeholder={type === "income" ? "e.g. Allowance" : type === "transfer" ? "e.g. Octopus top-up" : "e.g. MTR, Starbucks"} autoComplete="off" maxLength={120} />
        <datalist id="merchants">{merchants.map((m) => <option key={m} value={m} />)}</datalist>
      </div>

      {type !== "transfer" && (
        <div>
          <div className="flex items-center justify-between">
            <Label>Category</Label>
            {suggestion && !catTouched && <span className="flex items-center gap-1 text-xs text-accent-2"><Sparkles className="size-3" /> Suggested</span>}
          </div>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {orderedCats.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => { setCategoryId(c.id); setCatTouched(true); }}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-xl border p-2 text-[11px] leading-tight transition",
                  effectiveCategory === c.id ? "border-transparent bg-muted ring-2 ring-accent-2" : "hover:bg-muted",
                )}
              >
                <CatIcon icon={c.icon} color={c.color} size="md" />
                <span className="line-clamp-2 text-center">{c.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <Label>{type === "transfer" ? "From" : type === "income" ? "Into account" : "Paid with"}</Label>
        <AccountChips accounts={orderedAccounts} value={accountId} onChange={setAccountId} />
      </div>
      {type === "transfer" && (
        <div>
          <Label>To</Label>
          <AccountChips accounts={orderedAccounts.filter((a) => a.id !== accountId)} value={toAccountId ?? ""} onChange={setToAccountId} />
          <p className="mt-2 text-xs text-muted-foreground">Transfers (transit card top-ups, card repayments, moving to savings) don&apos;t count as spending.</p>
        </div>
      )}

      <div>
        <Label>Date</Label>
        <div className="mt-2 flex items-center gap-2">
          <Chip active={date === today} onClick={() => setDate(today)}>Today</Chip>
          <Chip active={date === yesterday} onClick={() => setDate(yesterday)}>Yesterday</Chip>
          <label className={cn("relative inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm", date !== today && date !== yesterday ? "border-transparent bg-primary text-primary-foreground" : "bg-card")}>
            <CalendarDays className="size-3.5" />
            {date !== today && date !== yesterday ? date : "Pick"}
            <input type="date" value={date} max={addDays(today, 365)} onChange={(e) => e.target.value && setDate(e.target.value)} className="absolute inset-0 opacity-0" aria-label="Pick date" />
          </label>
        </div>
      </div>

      <button type="button" onClick={() => setMore(!more)} className="flex items-center gap-1 text-sm text-muted-foreground">
        <ChevronDown className={cn("size-4 transition", more && "rotate-180")} /> Tags & notes
      </button>
      {more && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="tags">Tags</Label>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <span key={t} className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs">
                  #{t}
                  <button type="button" onClick={() => setTags(tags.filter((x) => x !== t))} aria-label={`Remove ${t}`}><X className="size-3" /></button>
                </span>
              ))}
            </div>
            <Input id="tags" value={tagDraft} onChange={(e) => setTagDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(); } }} onBlur={addTag} placeholder="e.g. date-night, exam-week" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" maxLength={1000} />
          </div>
        </div>
      )}

      <div className="sticky bottom-0 z-10 -mx-5 -mb-[calc(env(safe-area-inset-bottom)+1.25rem)] flex gap-2 border-t bg-background px-5 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 sm:-mb-5 sm:pb-3">
        {editing ? (
          <>
            <Button type="button" variant="outline" size="icon" className="size-12" aria-label="Delete" onClick={() => { deleteTransaction(editing.id); closeComposer(); }}>
              <Trash2 className="text-danger" />
            </Button>
            <Button type="button" variant="outline" size="icon" className="size-12" aria-label="Duplicate" title="Duplicate as new" onClick={() => {
              const { id: _i, created_at: _c, source: _s, import_hash: _h, ...rest } = editing;
              void _i; void _c; void _s; void _h;
              openComposer({ prefill: { ...rest, date: getToday() } });
            }}>
              <Copy />
            </Button>
            <Button type="submit" variant="brand" size="lg" className="h-12 flex-1" disabled={!valid || busy}>{busy && <Loader2 className="animate-spin" />}Save changes</Button>
          </>
        ) : (
          <>
            <Button type="button" variant="outline" size="lg" className="h-12" disabled={!valid || busy} onClick={() => save(true)}>+ Another</Button>
            <Button type="submit" variant="brand" size="lg" className="h-12 flex-1" disabled={!valid || busy}>
              {busy ? <Loader2 className="animate-spin" /> : null}
              Save {amt > 0 ? money(amt) : ""} <ArrowRight />
            </Button>
          </>
        )}
      </div>
    </form>
  );
}

function AccountChips({ accounts, value, onChange }: { accounts: { id: string; name: string; color: string }[]; value: string; onChange: (id: string) => void }) {
  return (
    <div className="no-scrollbar -mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1">
      {accounts.map((a) => (
        <Chip key={a.id} active={value === a.id} onClick={() => onChange(a.id)}>
          <span className="size-2 rounded-full" style={{ background: a.color }} />
          {a.name}
        </Chip>
      ))}
    </div>
  );
}
