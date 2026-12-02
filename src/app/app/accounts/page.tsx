"use client";
import * as React from "react";
import { ArrowLeftRight, CreditCard, Landmark, Plus, Banknote, PiggyBank, TramFront, CircleEllipsis, Trash2, CornerDownRight } from "lucide-react";
import { useStore } from "@/components/app/store";
import { PageHeader, TxGroups } from "@/components/app/bits";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { Empty } from "@/components/ui/misc";
import { accountBalances, currentPeriod, inPeriod } from "@/lib/finance";
import { ACCOUNT_KIND_LABEL, type Account, type AccountKind } from "@/lib/types";
import { cn, money } from "@/lib/utils";

const KIND_ICON: Record<AccountKind, typeof Landmark> = {
  bank: Landmark, savings: PiggyBank, debit_card: CreditCard, credit_card: CreditCard, cash: Banknote, ewallet: TramFront, other: CircleEllipsis,
};
const COLORS = ["#db0011", "#f5a623", "#22c55e", "#0ea5e9", "#6366f1", "#a855f7", "#ec4899", "#14b8a6", "#64748b"];

export default function AccountsPage() {
  const { accounts, transactions, openComposer } = useStore();
  const [editing, setEditing] = React.useState<Account | "new" | null>(null);
  const [selected, setSelected] = React.useState<string | null>(null);
  const { balance } = accountBalances(accounts, transactions);
  const month = currentPeriod("month");
  const active = accounts.filter((a) => !a.archived);
  const roots = active.filter((a) => !a.parent_id || !active.some((p) => p.id === a.parent_id));
  const children = (id: string) => active.filter((a) => a.parent_id === id);
  const spentVia = (id: string) => transactions.filter((t) => t.type === "expense" && t.account_id === id && inPeriod(t, month)).reduce((s, t) => s + t.amount, 0);
  const assets = roots.filter((a) => a.kind !== "credit_card").reduce((s, a) => s + (balance.get(a.id) ?? 0), 0);
  const owed = roots.filter((a) => a.kind === "credit_card").reduce((s, a) => s + Math.min(0, balance.get(a.id) ?? 0), 0);
  const sel = accounts.find((a) => a.id === selected);
  const selTx = sel ? transactions.filter((t) => t.account_id === sel.id || t.to_account_id === sel.id || children(sel.id).some((c) => c.id === t.account_id)) : [];

  return (
    <div className="space-y-6">
      <PageHeader title="Accounts" subtitle="Balances are opening balance + everything you've logged.">
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => openComposer({ prefill: { type: "transfer" } })}><ArrowLeftRight /> Transfer</Button>
          <Button size="sm" onClick={() => setEditing("new")}><Plus /> Add</Button>
        </div>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4"><p className="text-xs text-muted-foreground">Total in accounts</p><p className="mt-1 text-2xl font-semibold tracking-tight tabular">{money(assets, { compact: true })}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted-foreground">Owed on credit cards</p><p className={cn("mt-1 text-2xl font-semibold tracking-tight tabular", owed < 0 && "text-danger")}>{money(-owed, { compact: true })}</p></Card>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {roots.map((a) => {
          const I = KIND_ICON[a.kind];
          const kids = children(a.id);
          return (
            <Card key={a.id} className={cn("overflow-hidden transition", selected === a.id && "ring-2 ring-accent-2")}>
              <button onClick={() => setSelected(selected === a.id ? null : a.id)} className="flex w-full items-center gap-3 p-4 text-left">
                <span className="grid size-11 place-items-center rounded-xl text-white" style={{ background: a.color }}><I className="size-5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{a.name}</p>
                  <p className="text-xs text-muted-foreground">{ACCOUNT_KIND_LABEL[a.kind]} · {money(spentVia(a.id), { compact: true })} spent this month</p>
                </div>
                <p className={cn("text-right font-semibold tabular", (balance.get(a.id) ?? 0) < 0 && "text-danger")}>{money(balance.get(a.id) ?? 0)}</p>
              </button>
              {kids.map((k) => (
                <button key={k.id} onClick={() => setEditing(k)} className="flex w-full items-center gap-3 border-t px-4 py-2.5 text-left text-sm hover:bg-muted/50">
                  <CornerDownRight className="size-4 text-muted-foreground" />
                  <span className="size-2 rounded-full" style={{ background: k.color }} />
                  <span className="flex-1 truncate">{k.name}</span>
                  <span className="text-xs text-muted-foreground tabular">{money(spentVia(k.id), { compact: true })} this month</span>
                </button>
              ))}
              <div className="flex justify-end border-t px-2 py-1">
                <Button variant="ghost" size="sm" onClick={() => setEditing(a)}>Edit</Button>
              </div>
            </Card>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        Indented items (like a debit card or bank transfer service) are payment methods that draw from the account above, so they never double-count. Transit or e-wallet top-ups and credit card repayments should be logged as <b>transfers</b>.
      </p>

      {sel && (
        <section>
          <h2 className="mb-3 font-semibold tracking-tight">{sel.name} · activity</h2>
          {selTx.length ? <TxGroups txs={selTx.slice(0, 60)} /> : <Card><Empty title="No transactions on this account yet" /></Card>}
        </section>
      )}

      {accounts.some((a) => a.archived) && (
        <details className="text-sm text-muted-foreground">
          <summary className="cursor-pointer">Archived ({accounts.filter((a) => a.archived).length})</summary>
          <div className="mt-2 space-y-1">{accounts.filter((a) => a.archived).map((a) => <button key={a.id} onClick={() => setEditing(a)} className="block hover:text-foreground">{a.name}</button>)}</div>
        </details>
      )}

      <AccountSheet editing={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function AccountSheet({ editing, onClose }: { editing: Account | "new" | null; onClose: () => void }) {
  const { accounts, saveAccount, deleteAccount } = useStore();
  const a = editing && editing !== "new" ? editing : null;
  const [f, setF] = React.useState({ name: "", kind: "bank" as AccountKind, parent_id: "", opening: "0", color: COLORS[0], aliases: "", archived: false });
  React.useEffect(() => {
    if (!editing) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset form when a different account is opened
    setF({
      name: a?.name ?? "",
      kind: a?.kind ?? "bank",
      parent_id: a?.parent_id ?? "",
      opening: String(a?.opening_balance ?? 0),
      color: a?.color ?? COLORS[Math.floor(Math.random() * COLORS.length)],
      aliases: (a?.aliases ?? []).join(", "),
      archived: a?.archived ?? false,
    });
  }, [editing]); // eslint-disable-line react-hooks/exhaustive-deps
  const parents = accounts.filter((x) => !x.parent_id && x.id !== a?.id && ["bank", "savings", "credit_card"].includes(x.kind));
  return (
    <Sheet open={!!editing} onOpenChange={(o) => !o && onClose()} title={a ? "Edit account" : "New account or payment method"}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const row = await saveAccount({
            ...(a ? { id: a.id } : {}),
            name: f.name.trim(),
            kind: f.kind,
            parent_id: f.parent_id || null,
            opening_balance: Number(f.opening) || 0,
            color: f.color,
            aliases: f.aliases.split(",").map((s) => s.trim()).filter(Boolean),
            archived: f.archived,
          });
          if (row) onClose();
        }}
      >
        <div className="space-y-1"><Label>Name</Label><Input required maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Hang Seng Credit Card" /></div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1"><Label>Type</Label>
            <Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as AccountKind })}>
              {Object.entries(ACCOUNT_KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </div>
          <div className="space-y-1"><Label>Opening balance</Label><Input inputMode="decimal" value={f.opening} onChange={(e) => setF({ ...f, opening: e.target.value })} /></div>
        </div>
        <div className="space-y-1">
          <Label>Draws money from</Label>
          <Select value={f.parent_id} onChange={(e) => setF({ ...f, parent_id: e.target.value })}>
            <option value="">— Its own balance —</option>
            {parents.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
          <p className="text-xs text-muted-foreground">For a debit card or a transfer service, pick the bank account it pays from.</p>
        </div>
        <div className="space-y-1">
          <Label>Shortcut aliases</Label>
          <Input value={f.aliases} onChange={(e) => setF({ ...f, aliases: e.target.value })} placeholder="Names as they appear in Apple Wallet, comma-separated" />
        </div>
        <div className="space-y-1">
          <Label>Colour</Label>
          <div className="flex flex-wrap gap-2">
            {COLORS.map((c) => <button key={c} type="button" onClick={() => setF({ ...f, color: c })} className={cn("size-8 rounded-full ring-offset-2 ring-offset-background", f.color === c && "ring-2 ring-foreground")} style={{ background: c }} aria-label={c} />)}
          </div>
        </div>
        {a && (
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.archived} onChange={(e) => setF({ ...f, archived: e.target.checked })} className="size-4" /> Archived (hidden from quick add)</label>
        )}
        <div className="flex gap-2">
          {a && <Button type="button" variant="outline" size="icon" className="size-11" onClick={() => { if (confirm(`Delete ${a.name}? Accounts with transactions are archived instead.`)) { deleteAccount(a.id); onClose(); } }} aria-label="Delete account"><Trash2 className="text-danger" /></Button>}
          <Button type="submit" variant="brand" size="lg" className="flex-1">Save</Button>
        </div>
      </form>
    </Sheet>
  );
}
