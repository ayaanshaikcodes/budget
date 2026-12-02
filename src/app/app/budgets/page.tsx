"use client";
import * as React from "react";
import { Plus, Target, Trash2, Check } from "lucide-react";
import { useStore } from "@/components/app/store";
import { PageHeader } from "@/components/app/bits";
import { CatIcon } from "@/components/app/cat-icon";
import { InsightCard } from "@/components/app/insight";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Progress, Empty, Switch } from "@/components/ui/misc";
import { Sheet } from "@/components/ui/sheet";
import { buildInsights, currentPeriod, limitStatus, spendByCategory, stats } from "@/lib/finance";
import type { SavingsGoal } from "@/lib/types";
import { cn, currencySymbol, daysInMonth, money, monthLabel, shiftMonth, today } from "@/lib/utils";

function MoneyField({ value, onSave, placeholder, className }: { value: number | null; onSave: (v: number | null) => void; placeholder?: string; className?: string }) {
  const [v, setV] = React.useState(value == null ? "" : String(value));
  // eslint-disable-next-line react-hooks/set-state-in-effect -- sync external value into draft
  React.useEffect(() => setV(value == null ? "" : String(value)), [value]);
  const commit = () => {
    const n = v.trim() === "" ? null : Number(v.replace(/,/g, ""));
    if (n !== null && (!isFinite(n) || n < 0)) return setV(value == null ? "" : String(value));
    if (n !== value) onSave(n);
  };
  return (
    <div className={cn("relative", className)}>
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{currencySymbol()}</span>
      <Input inputMode="decimal" value={v} placeholder={placeholder ?? "No limit"} onChange={(e) => setV(e.target.value.replace(/[^0-9.,]/g, ""))} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()} className="h-10 tabular" style={{ paddingLeft: `${currencySymbol().length * 0.6 + 1.4}rem` }} />
    </div>
  );
}

export default function BudgetsPage() {
  const { profile, categories, transactions, updateProfile, saveCategory, goals } = useStore();
  const month = currentPeriod("month");
  const s = stats(transactions, profile, categories, month);
  const rows = spendByCategory(transactions, categories, month).filter((r) => r.category.id !== "uncategorised");
  const insights = buildInsights(transactions, categories, profile);
  const ym = month.label;
  const prevYm = shiftMonth(ym, -1);
  const prevRows = spendByCategory(transactions, categories, { start: prevYm + "-01", end: prevYm + "-31" });
  const day = Number(today().slice(8, 10));
  const saved = s.income - s.expenses;
  const goal = profile?.savings_goal_monthly ?? null;
  const catLimitTotal = categories.filter((c) => c.type === "expense").reduce((a, c) => a + (c.monthly_limit ?? 0), 0);
  const potential = insights.reduce((a, i) => a + (i.saving ?? 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Budgets & insights" subtitle={`${monthLabel(ym)} · day ${day} of ${daysInMonth(ym)}`} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Overall monthly budget</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-end gap-4">
              <div className="flex-1">
                <p className="text-3xl font-semibold tracking-tight tabular">{money(s.expenses, { compact: true })}</p>
                <p className="text-sm text-muted-foreground">
                  spent of {s.budget ? money(s.budget, { compact: true }) : "no budget yet"}
                  {s.budget ? ` · ${s.remaining >= 0 ? money(s.remaining, { compact: true }) + " left" : money(-s.remaining, { compact: true }) + " over"}` : ""}
                </p>
              </div>
              <div className="w-44 space-y-1"><Label>Monthly budget</Label><MoneyField value={profile?.monthly_budget ?? null} onSave={(v) => updateProfile({ monthly_budget: v })} placeholder={catLimitTotal ? String(catLimitTotal) : "e.g. 6000"} /></div>
            </div>
            {s.budget > 0 && (
              <>
                <Progress value={(s.expenses / s.budget) * 100} tone={limitStatus(s.expenses, s.budget)} className="h-3" />
                <p className="text-xs text-muted-foreground">
                  To stay on budget: about {money(Math.max(0, s.remaining) / Math.max(1, daysInMonth(ym) - day + 1), { compact: true })}/day for the rest of the month.
                  {!profile?.monthly_budget && catLimitTotal ? " (Using the sum of your category limits.)" : ""}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Monthly savings goal</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-3xl font-semibold tracking-tight tabular">{money(saved, { compact: true })}</p>
            <p className="text-sm text-muted-foreground">saved this month (income − expenses)</p>
            {goal ? <Progress value={(Math.max(0, saved) / goal) * 100} /> : null}
            <div className="space-y-1"><Label>Goal</Label><MoneyField value={goal} onSave={(v) => updateProfile({ savings_goal_monthly: v })} placeholder="e.g. 2000" /></div>
          </CardContent>
        </Card>
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold tracking-tight">Insights</h2>
          {potential > 0 && <span className="rounded-full bg-success/12 px-2.5 py-1 text-xs font-medium text-success">Potential savings ≈ {money(potential, { compact: true })}/mo</span>}
        </div>
        {insights.length ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">{insights.map((i) => <InsightCard key={i.id} i={i} />)}</div>
        ) : (
          <Card><Empty title="No red flags right now">Insights appear as you log more — overspending, repeat small buys, forgotten subscriptions.</Empty></Card>
        )}
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Category limits</CardTitle>
            <span className="text-xs text-muted-foreground">Warns at 80%, alerts at 100%</span>
          </CardHeader>
          <CardContent className="divide-y p-0 px-5 pb-2">
            {rows.map((r) => {
              const st = limitStatus(r.spent, r.limit);
              return (
                <div key={r.category.id} className="flex items-center gap-3 py-3">
                  <CatIcon icon={r.category.icon} color={r.category.color} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate font-medium">{r.category.name}</span>
                      <span className={cn("tabular text-xs", st === "over" ? "text-danger" : st === "warn" ? "text-warning" : "text-muted-foreground")}>
                        {money(r.spent, { compact: true })}{r.limit ? ` · ${Math.round((r.spent / r.limit) * 100)}%` : ""}
                      </span>
                    </div>
                    {r.limit ? <Progress value={(r.spent / r.limit) * 100} tone={st} className="mt-1.5 h-1.5" /> : <div className="mt-1.5 h-1.5" />}
                    <label className="mt-1.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                      <Switch checked={r.category.essential} onChange={(v) => saveCategory({ id: r.category.id, name: r.category.name, type: r.category.type, essential: v })} label="Essential" />
                      Essential {r.category.essential ? "(excluded from cut suggestions)" : ""}
                    </label>
                  </div>
                  <MoneyField className="w-32" value={r.limit} onSave={(v) => saveCategory({ id: r.category.id, name: r.category.name, type: r.category.type, monthly_limit: v })} />
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Monthly summary · vs {monthLabel(prevYm, true)}</CardTitle></CardHeader>
          <CardContent className="space-y-2.5">
            {rows.filter((r) => r.spent > 0).slice(0, 6).map((r, idx) => {
              const before = prevRows.find((p) => p.category.id === r.category.id)?.spent ?? 0;
              const diff = r.spent - before;
              return (
                <div key={r.category.id} className="flex items-center gap-3 text-sm">
                  <span className="w-4 text-xs text-muted-foreground tabular">{idx + 1}</span>
                  <span className="flex-1 truncate">{r.category.name}</span>
                  <span className="tabular font-medium">{money(r.spent, { compact: true })}</span>
                  <span className={cn("w-20 text-right text-xs tabular", diff > 0 ? "text-danger" : diff < 0 ? "text-success" : "text-muted-foreground")}>
                    {before ? `${diff > 0 ? "+" : "−"}${money(Math.abs(diff), { compact: true, short: true })}` : "new"}
                  </span>
                </div>
              );
            })}
            {rows.every((r) => r.spent === 0) && <p className="text-sm text-muted-foreground">No spending yet this month.</p>}
            <div className="mt-3 border-t pt-3 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">This month so far</span><span className="tabular font-medium">{money(s.expenses, { compact: true })}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">All of {monthLabel(prevYm, true)}</span><span className="tabular">{money(prevRows.reduce((a, r) => a + r.spent, 0), { compact: true })}</span></div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Goals goals={goals} />
    </div>
  );
}

function Goals({ goals }: { goals: SavingsGoal[] }) {
  const { saveGoal, deleteGoal } = useStore();
  const [open, setOpen] = React.useState(false);
  const [edit, setEdit] = React.useState<SavingsGoal | null>(null);
  const [form, setForm] = React.useState({ name: "", emoji: "🎯", target: "", saved: "", date: "" });
  const start = (g?: SavingsGoal) => {
    setEdit(g ?? null);
    setForm({ name: g?.name ?? "", emoji: g?.emoji ?? "🎯", target: g ? String(g.target_amount) : "", saved: g ? String(g.saved_amount) : "", date: g?.target_date ?? "" });
    setOpen(true);
  };
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold tracking-tight">Savings goals</h2>
        <Button size="sm" variant="outline" onClick={() => start()}><Plus /> New goal</Button>
      </div>
      {goals.length === 0 ? (
        <Card><Empty icon={<Target className="size-5" />} title="Save for something specific">Exchange semester, a new laptop, an emergency fund — goals make saving feel real.</Empty></Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {goals.map((g) => {
            const pct = (g.saved_amount / g.target_amount) * 100;
            let perMonth: number | null = null;
            if (g.target_date) {
              const [ty, tm] = g.target_date.split("-").map(Number);
              const [cy, cm] = today().split("-").map(Number);
              const months = Math.max(1, (ty - cy) * 12 + (tm - cm));
              perMonth = Math.max(0, (g.target_amount - g.saved_amount) / months);
            }
            return (
              <button key={g.id} onClick={() => start(g)} className="rounded-2xl border bg-card p-4 text-left transition hover:-translate-y-0.5 hover:shadow-lg">
                <div className="flex items-center gap-2"><span className="text-2xl">{g.emoji}</span><span className="font-medium">{g.name}</span>{pct >= 100 && <Check className="ml-auto size-4 text-success" />}</div>
                <p className="mt-3 tabular"><span className="text-xl font-semibold">{money(g.saved_amount, { compact: true })}</span> <span className="text-sm text-muted-foreground">/ {money(g.target_amount, { compact: true })}</span></p>
                <Progress value={pct} className="mt-2" />
                <p className="mt-2 text-xs text-muted-foreground">{Math.round(pct)}%{perMonth != null && pct < 100 ? ` · ${money(perMonth, { compact: true })}/month to hit ${g.target_date}` : ""}</p>
              </button>
            );
          })}
        </div>
      )}
      <Sheet open={open} onOpenChange={setOpen} title={edit ? "Edit goal" : "New savings goal"}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const target = Number(form.target);
            if (!form.name.trim() || !(target > 0)) return;
            await saveGoal({ ...(edit ? { id: edit.id } : {}), name: form.name.trim(), emoji: form.emoji || "🎯", target_amount: target, saved_amount: Number(form.saved) || 0, target_date: form.date || null });
            setOpen(false);
          }}
        >
          <div className="grid grid-cols-[64px_1fr] gap-2">
            <div className="space-y-1"><Label>Emoji</Label><Input value={form.emoji} maxLength={4} onChange={(e) => setForm({ ...form, emoji: e.target.value })} className="text-center" /></div>
            <div className="space-y-1"><Label>Name</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Exchange semester" /></div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1"><Label>Target ({currencySymbol()})</Label><Input required inputMode="decimal" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} /></div>
            <div className="space-y-1"><Label>Saved so far</Label><Input inputMode="decimal" value={form.saved} onChange={(e) => setForm({ ...form, saved: e.target.value })} /></div>
          </div>
          <div className="space-y-1"><Label>Target date (optional)</Label><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
          <div className="flex gap-2">
            {edit && <Button type="button" variant="outline" size="icon" className="size-11" onClick={() => { deleteGoal(edit.id); setOpen(false); }} aria-label="Delete goal"><Trash2 className="text-danger" /></Button>}
            <Button type="submit" variant="brand" size="lg" className="flex-1">Save goal</Button>
          </div>
        </form>
      </Sheet>
    </section>
  );
}
