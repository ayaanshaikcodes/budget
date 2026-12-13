"use client";
import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle, ArrowRight, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, Flame, Sparkles, PenLine, PiggyBank, TrendingDown, TrendingUp, Wallet,
  Landmark, CreditCard, Banknote, TramFront, CircleEllipsis,
} from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useStore } from "@/components/app/store";
import { Delta, TxRow, useSeries } from "@/components/app/bits";
import { InsightCard } from "@/components/app/insight";
import { PendingTaps } from "@/components/app/pending-taps";
import { HideAmountsButton } from "@/components/app/hide-amounts";
import { CatIcon } from "@/components/app/cat-icon";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Segmented, Empty } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { accountBalances, buildInsights, currentPeriod, freeToSpend, limitStatus, monthHistory, monthlyPace, spendByCategory, stats, type FreeToSpend, type Period } from "@/lib/finance";
import type { AccountKind, Transaction } from "@/lib/types";
import { addDays, areAmountsHidden, cn, currentHour, money, monthLabel, prettyDate, today as getToday } from "@/lib/utils";

const KIND_ICON: Record<AccountKind, typeof Landmark> = {
  bank: Landmark, savings: PiggyBank, debit_card: CreditCard, credit_card: CreditCard, cash: Banknote, ewallet: TramFront, other: CircleEllipsis,
};

/** Consecutive days (ending today, or yesterday if nothing yet today) with at least one logged transaction. */
function loggingStreak(txs: Transaction[], today: string) {
  const days = new Set(txs.map((t) => t.date));
  let d = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

const dayCount = (p: Period) => Math.round((Date.parse(p.end) - Date.parse(p.start)) / 86400000) + 1;

export default function Dashboard() {
  const { profile, categories, transactions, accounts, openComposer } = useStore();
  const [kind, setKind] = React.useState<"week" | "month">("month");
  const [offset, setOffset] = React.useState(0);
  const today = getToday();
  const isCurrent = offset === 0;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const period = React.useMemo(() => currentPeriod(kind, offset), [kind, offset, today]);

  // Heavy number-crunching is cached and only reruns when data or the period changes.
  const { s, p, rows, insights, streak, loggedToday, free } = React.useMemo(() => {
    const prev = currentPeriod(kind, offset - 1);
    // compare like-for-like: the same number of elapsed days in the previous period
    const elapsed = offset === 0 ? Math.round((Date.parse(today) - Date.parse(period.start)) / 86400000) : 99;
    const prevCut = { ...prev, end: addDays(prev.start, elapsed) < prev.end ? addDays(prev.start, elapsed) : prev.end };
    return {
      s: stats(transactions, profile, categories, period),
      p: stats(transactions, profile, categories, prevCut),
      rows: spendByCategory(transactions, categories, period).filter((r) => r.spent > 0 || r.limit),
      insights: offset === 0 ? buildInsights(transactions, categories, profile) : [],
      streak: loggingStreak(transactions, today),
      loggedToday: transactions.some((t) => t.date === today),
      free: offset === 0 ? freeToSpend(transactions, categories, profile) : null,
    };
  }, [transactions, categories, profile, period, kind, offset, today]);
  const recent = transactions.slice(0, 6);
  const hour = currentHour();
  const greeting = hour < 5 ? "Late night" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const name = profile?.display_name?.split(" ")[0];
  const periodLabel = kind === "month" ? monthLabel(period.label) : `${prettyDate(period.start)} – ${prettyDate(period.end)}`;
  const title = isCurrent ? (kind === "month" ? "This month" : "This week") : periodLabel;

  return (
    <div className="min-w-0 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="rise">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            {greeting}{name ? `, ${name}` : ""}
            {streak >= 2 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-warning/12 px-2 py-0.5 text-[11px] font-semibold text-warning" title="Days in a row with something logged">
                <Flame className="size-3" /> {streak}-day streak
              </span>
            )}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Segmented value={kind} onChange={(v) => { setKind(v); setOffset(0); }} options={[{ value: "week", label: "Week" }, { value: "month", label: "Month" }]} />
          <div className="flex rounded-xl bg-muted p-1">
            <button onClick={() => setOffset(offset - 1)} className="grid size-8 place-items-center rounded-lg hover:bg-card" aria-label="Previous period"><ChevronLeft className="size-4" /></button>
            <button onClick={() => setOffset(Math.min(0, offset + 1))} disabled={isCurrent} className="grid size-8 place-items-center rounded-lg hover:bg-card disabled:opacity-30" aria-label="Next period"><ChevronRight className="size-4" /></button>
          </div>
        </div>
      </div>

      <PendingTaps />

      <Hero period={period} spent={s.expenses} prevSpent={p.expenses} budget={s.budget} isCurrent={isCurrent} today={today} free={free} />

      {isCurrent && !loggedToday && hour >= 17 && (
        <button onClick={() => openComposer()} className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-accent-2/50 bg-accent-2/5 p-4 text-left transition hover:bg-accent-2/10">
          <PenLine className="size-5 text-accent-2" />
          <div className="flex-1">
            <p className="text-sm font-medium">Nothing logged today yet</p>
            <p className="text-xs text-muted-foreground">Your commute, lunch, that coffee? Takes 5 seconds.</p>
          </div>
          <ArrowRight className="size-4 text-muted-foreground" />
        </button>
      )}

      {/* The four headline numbers */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat glow="#2dd4bf" label={kind === "month" ? "Monthly income" : "Income"} value={money(s.income, { compact: true })} icon={<TrendingUp className="size-4" />} foot={<Delta now={s.income} prev={p.income} />} />
        <Stat glow="#818cf8" label="Total expenses" value={money(s.expenses, { compact: true })} icon={<TrendingDown className="size-4" />} foot={<Delta now={s.expenses} prev={p.expenses} invert />} />
        <Stat
          glow="#5eead4"
          label="Remaining budget"
          value={s.budget ? money(s.remaining, { compact: true }) : "—"}
          icon={<Wallet className="size-4" />}
          tone={s.budget && s.remaining < 0 ? "danger" : undefined}
          foot={s.budget ? <span className="text-xs text-muted-foreground">of {money(s.budget, { compact: true })}</span> : <Link href="/app/budgets" className="text-xs text-accent-2">Set a budget →</Link>}
        />
        <Stat
          glow="#c084fc"
          label="Savings rate"
          value={s.savingsRate == null ? "—" : `${Math.round(s.savingsRate * 100)}%`}
          icon={<PiggyBank className="size-4" />}
          tone={s.savingsRate != null && s.savingsRate < 0 ? "danger" : undefined}
          foot={<span className="text-xs text-muted-foreground">{s.income ? `${money(s.income - s.expenses, { compact: true })} kept` : "Log income to see this"}</span>}
        />
      </div>

      <AccountsStrip accounts={accounts} transactions={transactions} />

      {insights.length > 0 && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {insights.slice(0, 4).map((i) => <InsightCard key={i.id} i={i} />)}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <WhereItWent rows={rows} total={s.expenses} kind={kind} period={period} />
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recent</CardTitle>
            <Link href="/app/transactions" className="text-xs text-muted-foreground hover:text-foreground">See all</Link>
          </CardHeader>
          <CardContent className="px-3 pt-2">
            {recent.length ? recent.map((t) => <TxRow key={t.id} t={t} showDate />) : (
              <Empty title="No transactions yet">
                <Button className="mt-3" variant="brand" size="sm" onClick={() => openComposer()}>Add one</Button>
              </Empty>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {kind === "month" && <PaceChart ym={period.label} budget={s.budget} />}
        <HistoryChart />
      </div>

    </div>
  );
}

/* ---------------- Hero: spent, pace and safe-to-spend ---------------- */

function Hero({ period, spent, prevSpent, budget, isCurrent, today, free }: { period: Period; spent: number; prevSpent: number; budget: number; isCurrent: boolean; today: string; free: FreeToSpend | null }) {
  const { transactions } = useStore();
  const c = useSeries();
  const days = dayCount(period);
  const dayIdx = isCurrent ? Math.round((Date.parse(today) - Date.parse(period.start)) / 86400000) + 1 : days;
  const left = budget - spent;
  const daysLeft = Math.max(1, days - dayIdx + 1);
  const perDay = left / daysLeft;
  const usedPct = budget ? Math.min(100, (spent / budget) * 100) : 0;
  const pacePct = budget ? Math.min(100, (dayIdx / days) * 100) : 0;
  const st = limitStatus(spent, budget || null);
  const ahead = budget > 0 && spent > (budget * dayIdx) / days;

  const daily = React.useMemo(() => Array.from({ length: days }, (_, i) => {
    const d = addDays(period.start, i);
    const v = transactions.filter((t) => t.type === "expense" && t.date === d).reduce((a, t) => a + t.amount, 0);
    return { d, label: new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short" }), v, future: d > today };
  }), [transactions, period.start, days, today]);

  return (
    <div className="hero-glow rise relative rounded-[26px] p-px">
    <div className="hero-card relative overflow-hidden rounded-[25px] p-5 md:p-6">
      <div className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-[radial-gradient(closest-side,rgba(129,140,248,.28),transparent)]" />
      <div className="pointer-events-none absolute -bottom-28 -left-10 size-72 rounded-full bg-[radial-gradient(closest-side,rgba(94,234,212,.18),transparent)]" />
      {free && free.baseKind !== "none" && <FreePanel f={free} />}
      <div className="relative grid gap-5 md:grid-cols-[1fr_1.1fr] md:items-end">
        <div>
          <div className="-my-1 flex items-center gap-1">
            <p className="text-sm text-muted-foreground">Spent {isCurrent ? "so far" : ""}</p>
            <HideAmountsButton />
          </div>
          <div className="mt-1 flex items-baseline gap-3">
            <p className="hero-number text-[40px] font-semibold leading-none tracking-[-0.03em] tabular md:text-5xl">{money(spent, { compact: true })}</p>
            <Delta now={spent} prev={prevSpent} invert />
          </div>

          {budget > 0 ? (
            <>
              <div className="relative mt-5 h-2.5 rounded-full bg-muted" role="img" aria-label={`${Math.round(usedPct)}% of budget used`}>
                <div
                  className={cn("absolute inset-y-0 left-0 rounded-full transition-[width] duration-700", st === "over" ? "bg-danger" : st === "warn" ? "bg-warning" : "brand-gradient")}
                  style={{ width: `${usedPct}%` }}
                />
                {isCurrent && <div className="absolute -top-1 h-[18px] w-0.5 rounded bg-foreground/60" style={{ left: `calc(${pacePct}% - 1px)` }} title="Where an even pace would be today" />}
              </div>
              <div className="mt-2 flex justify-between text-xs text-muted-foreground">
                <span>{Math.round((spent / budget) * 100)}% of {money(budget, { compact: true })}</span>
                {isCurrent && <span className={ahead ? "text-warning" : "text-success"}>{ahead ? "Ahead of pace" : "On track"}</span>}
              </div>
              {isCurrent && (
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-2xl bg-background/60 p-3">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Budget left</p>
                    <p className={cn("mt-0.5 text-lg font-semibold tabular", left < 0 && "text-danger")}>{money(left, { compact: true })}</p>
                  </div>
                  <div className="rounded-2xl bg-background/60 p-3">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Safe per day</p>
                    <p className={cn("mt-0.5 text-lg font-semibold tabular", perDay < 0 && "text-danger")}>{perDay > 0 ? money(perDay, { compact: true }) : money(0, { compact: true })}</p>
                    <p className="text-[11px] text-muted-foreground">for {daysLeft} day{daysLeft === 1 ? "" : "s"}</p>
                  </div>
                </div>
              )}
            </>
          ) : (
            <Link href="/app/budgets" className="mt-4 inline-flex items-center gap-1 text-sm text-accent-2">Set a monthly budget to see your daily allowance <ArrowRight className="size-3.5" /></Link>
          )}
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
            <span>Daily spending</span>
            {budget > 0 && <span className="flex items-center gap-1.5"><span className="w-4 border-t border-dashed border-current opacity-70" />Daily budget {money(budget / days, { compact: true })}</span>}
          </div>
          <div className="h-24 md:h-28">
            <ResponsiveContainer>
              <BarChart data={daily} margin={{ left: 0, right: 0, top: 4, bottom: 0 }} barCategoryGap={days > 10 ? 2 : 8}>
                <XAxis dataKey="label" hide />
                <YAxis hide domain={[0, (max: number) => Math.max(max * 1.1, budget && days ? (budget / days) * 1.25 : 1)]} />
                {budget > 0 && <ReferenceLine y={budget / days} stroke={c.axis} strokeOpacity={0.6} strokeDasharray="3 4" ifOverflow="extendDomain" />}
                <Tooltip content={<ChartTip />} cursor={{ fill: c.grid, radius: 4 }} />
                <Bar dataKey="v" name="Spent" radius={[4, 4, 4, 4]} maxBarSize={22} minPointSize={2} animationDuration={450} animationEasing="ease-out">
                  {daily.map((d) => (
                    <Cell key={d.d} fill={d.future ? c.grid : d.d === today ? c.income : c.expense} fillOpacity={d.future ? 1 : d.d === today ? 1 : 0.85} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
            <span>{daily[0]?.label}</span>
            {isCurrent && <span className="flex items-center gap-1"><span className="size-2 rounded-sm" style={{ background: c.income }} />Today</span>}
            <span>{daily[daily.length - 1]?.label}</span>
          </div>
        </div>
      </div>
    </div>
    </div>
  );
}

/* ---------------- Free to spend ---------------- */

const ordinal = (n: number) => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th");

function FreePanel({ f }: { f: FreeToSpend }) {
  const [open, setOpen] = React.useState(false);
  const negative = f.free < 0;
  const row = (label: string, v: number, sign: "+" | "−") => (
    <div className="flex items-center justify-between py-1">
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular">{sign} {money(v, { compact: true })}</span>
    </div>
  );
  return (
    <div className="relative mb-5">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className={cn("free-panel flex w-full items-center gap-3 rounded-2xl p-4 text-left transition", negative && "free-panel-neg")}
      >
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", negative ? "bg-danger/15 text-danger" : "bg-accent/15 text-accent")}>
          <Sparkles className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Free to spend</p>
          <p className={cn("text-[28px] font-semibold leading-tight tracking-tight tabular", negative ? "text-danger" : "free-number")}>{money(f.free, { compact: true })}</p>
          <p className="text-xs text-muted-foreground">
            {negative ? "Over by this much after savings and bills" : `≈ ${money(f.perDay, { compact: true })}/day for ${f.daysLeft} day${f.daysLeft === 1 ? "" : "s"}`}
          </p>
        </div>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition", open && "rotate-180")} />
      </button>
      {open && (
        <div className="mt-2 rounded-2xl bg-background/60 px-4 py-3 text-sm">
          {row(f.baseKind === "income" ? "Income this month" : "Monthly budget", f.base, "+")}
          {f.baseKind === "income" && f.savings > 0 && row("Savings goal", f.savings, "−")}
          {row("Spent so far", f.spent, "−")}
          {row(f.bills.length ? `Bills still to come (${f.bills.length})` : "Bills still to come", f.billsTotal, "−")}
          {f.bills.length > 0 && (
            <div className="mb-1 ml-3 border-l pl-3 text-xs text-muted-foreground">
              {f.bills.slice(0, 6).map((b) => (
                <div key={b.description} className="flex justify-between py-0.5"><span className="truncate">{b.description} · ~{ordinal(b.expectedDay)}</span><span className="tabular">{money(b.amount, { compact: true })}</span></div>
              ))}
            </div>
          )}
          <div className="mt-1 flex items-center justify-between border-t pt-2 font-semibold">
            <span>Free to spend</span>
            <span className={cn("tabular", negative && "text-danger")}>{money(f.free, { compact: true })}</span>
          </div>
          {f.baseKind === "budget" && <p className="mt-2 text-xs text-muted-foreground">No income logged this month yet, so this uses your monthly budget. Log income to include your savings goal.</p>}
          {f.baseKind === "income" && !f.savings && <p className="mt-2 text-xs text-muted-foreground">Set a monthly savings goal in Budgets to keep it out of this number.</p>}
        </div>
      )}
    </div>
  );
}

/* ---------------- Stat tile ---------------- */

function Stat({ label, value, icon, foot, tone, glow }: { label: string; value: string; icon: React.ReactNode; foot?: React.ReactNode; tone?: "danger"; glow: string }) {
  return (
    <Card className="stat-card rise relative overflow-hidden p-4" style={{ "--glow": glow } as React.CSSProperties}>
      <div className="flex items-center justify-between text-muted-foreground">
        <span className="text-xs font-medium">{label}</span>
        <span className="stat-icon grid size-7 place-items-center rounded-lg">{icon}</span>
      </div>
      <p className={cn("mt-2 text-[22px] font-semibold tracking-tight tabular md:text-2xl", tone === "danger" && "text-danger")}>{value}</p>
      <div className="mt-0.5 min-h-5">{foot}</div>
    </Card>
  );
}

/* ---------------- Accounts strip ---------------- */

function AccountsStrip({ accounts, transactions }: { accounts: ReturnType<typeof useStore>["accounts"]; transactions: Transaction[] }) {
  const { balance } = accountBalances(accounts, transactions);
  const active = accounts.filter((a) => !a.archived);
  const roots = active.filter((a) => !a.parent_id || !active.some((p) => p.id === a.parent_id));
  if (!roots.length) return null;
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-medium text-muted-foreground">Accounts</h2>
        <Link href="/app/accounts" className="text-xs text-muted-foreground hover:text-foreground">Manage</Link>
      </div>
      <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
        {roots.map((a) => {
          const I = KIND_ICON[a.kind];
          const b = balance.get(a.id) ?? 0;
          return (
            <Link key={a.id} href="/app/accounts" className="acct-card relative min-w-[150px] snap-start overflow-hidden rounded-2xl border bg-card p-3.5 transition hover:-translate-y-0.5" style={{ "--glow": a.color } as React.CSSProperties}>
              <div className="flex items-center gap-2">
                <span className="grid size-7 place-items-center rounded-lg text-white shadow-[0_4px_14px_-2px_var(--glow)]" style={{ background: a.color }}><I className="size-3.5" /></span>
                <span className="truncate text-xs font-medium text-muted-foreground">{a.name}</span>
              </div>
              <p className={cn("mt-2 text-lg font-semibold tracking-tight tabular", b < 0 && "text-danger")}>{money(b, { compact: true })}</p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/* ---------------- Where it went: donut + category limits ---------------- */

function WhereItWent({ rows, total, kind, period }: { rows: ReturnType<typeof spendByCategory>; total: number; kind: "week" | "month"; period: Period }) {
  const { transactions } = useStore();
  const c = useSeries();
  const [hover, setHover] = React.useState<string | null>(null);
  const [open, setOpen] = React.useState<string | null>(null);
  const [firstPaint, setFirstPaint] = React.useState(true);
  React.useEffect(() => {
    // animate the donut once on arrival, never again on hover/tap
    const t = setTimeout(() => setFirstPaint(false), 650);
    return () => clearTimeout(t);
  }, []);

  const spentRows = rows.filter((r) => r.spent > 0);
  // at most 6 slices; the rest fold into "more"
  const top = spentRows.slice(0, 5);
  const restTotal = spentRows.slice(5).reduce((a, r) => a + r.spent, 0);
  const slices = React.useMemo(
    () => [
      ...top.map((r) => ({ id: r.category.id, name: r.category.name, value: r.spent, color: r.category.color })),
      ...(restTotal > 0 ? [{ id: "rest", name: `${spentRows.length - 5} more`, value: restTotal, color: "#94a3b8" }] : []),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows],
  );
  const focus = open ?? hover;
  const activeSlice = slices.find((sl) => sl.id === focus);

  // transactions per category for this period, newest first
  const byCat = React.useMemo(() => {
    const m = new Map<string, Transaction[]>();
    for (const t of transactions) {
      if (t.type !== "expense" || t.date < period.start || t.date > period.end) continue;
      const k = t.category_id ?? "uncategorised";
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(t);
    }
    return m;
  }, [transactions, period.start, period.end]);

  const toggle = (id: string) => setOpen((o) => (o === id || id === "rest" ? null : id));
  const ym = period.start.slice(0, 7);

  return (
    <Card className="lg:col-span-3">
      <CardHeader>
        <CardTitle>Where it went</CardTitle>
        <Link href="/app/budgets" className="text-xs text-muted-foreground hover:text-foreground">Edit limits</Link>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <Empty title="No spending yet" icon={<Wallet className="size-5" />}>Tap the glowing + to add your first expense.</Empty>
        ) : (
          <div className="grid gap-5 sm:grid-cols-[180px_1fr]">
            {slices.length > 0 && (
              <div className="relative mx-auto size-[180px] sm:sticky sm:top-4">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={slices}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={62}
                      outerRadius={86}
                      paddingAngle={slices.length > 1 ? 2 : 0}
                      cornerRadius={4}
                      stroke={c.surface}
                      strokeWidth={2}
                      startAngle={90}
                      endAngle={-270}
                      onMouseEnter={(_, i) => setHover(slices[i].id)}
                      onMouseLeave={() => setHover(null)}
                      onClick={(_, i) => toggle(slices[i].id)}
                      isAnimationActive={firstPaint}
                      animationDuration={550}
                      animationEasing="ease-out"
                    >
                      {slices.map((sl) => <Cell key={sl.id} fill={sl.color} fillOpacity={!focus || focus === sl.id ? 1 : 0.3} style={{ transition: "fill-opacity .2s", cursor: "pointer", outline: "none" }} />)}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                  <div>
                    <p className="text-[11px] text-muted-foreground">{activeSlice ? activeSlice.name : "Total"}</p>
                    <p className="text-lg font-semibold tracking-tight tabular">{money(activeSlice ? activeSlice.value : total, { compact: true })}</p>
                    {activeSlice && total > 0 && <p className="text-[11px] text-muted-foreground tabular">{Math.round((activeSlice.value / total) * 100)}%</p>}
                  </div>
                </div>
              </div>
            )}
            <div className="space-y-1">
              {rows.slice(0, 8).map((r) => {
                const id = r.category.id;
                const limit = r.limit ? (kind === "week" ? (r.limit * 7) / 30.4 : r.limit) : null;
                const st = limitStatus(r.spent, limit);
                const share = total ? Math.round((r.spent / total) * 100) : 0;
                const txs = byCat.get(id) ?? [];
                const isOpen = open === id;
                return (
                  <div key={id} className={cn("rounded-xl transition-colors duration-200", isOpen && "bg-muted/50")}>
                    <button
                      type="button"
                      onMouseEnter={() => setHover(id)}
                      onMouseLeave={() => setHover(null)}
                      onClick={() => txs.length && toggle(id)}
                      aria-expanded={isOpen}
                      className={cn(
                        "block w-full rounded-xl px-2 py-2 text-left transition-[opacity,transform] duration-200 active:scale-[.985]",
                        focus && focus !== id && slices.some((sl) => sl.id === focus) && !isOpen && "opacity-50",
                      )}
                    >
                      <div className="flex items-center gap-2.5 text-sm">
                        <CatIcon icon={r.category.icon} color={r.category.color} size="sm" />
                        <span className="flex-1 truncate">{r.category.name}</span>
                        {st !== "ok" && (
                          <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium", st === "over" ? "bg-danger/12 text-danger" : "bg-warning/15 text-warning")}>
                            {st === "over" ? <CircleAlert className="size-3" /> : <AlertTriangle className="size-3" />}
                            {st === "over" ? "Over" : "80%+"}
                          </span>
                        )}
                        <span className="tabular text-muted-foreground">
                          <span className="font-medium text-foreground">{money(r.spent, { compact: true })}</span>
                          {limit ? ` / ${money(limit, { compact: true })}` : r.spent ? ` · ${share}%` : ""}
                        </span>
                        {txs.length > 0 && <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-300", isOpen && "rotate-180")} />}
                      </div>
                      {limit ? (
                        <div className="relative mt-1.5 h-1.5 rounded-full bg-muted">
                          <div
                            className={cn("absolute inset-y-0 left-0 rounded-full transition-[width] duration-500", st === "over" ? "bg-danger" : st === "warn" ? "bg-warning" : "")}
                            style={{ width: `${Math.min(100, (r.spent / limit) * 100)}%`, background: st === "ok" ? r.category.color : undefined }}
                          />
                        </div>
                      ) : null}
                    </button>
                    {txs.length > 0 && (
                      <div className="expander" data-open={isOpen}>
                        <div>
                          <div className="px-1 pb-2">
                            <p className="px-2 pb-1 pt-0.5 text-[11px] text-muted-foreground">
                              {txs.length} transaction{txs.length === 1 ? "" : "s"} · avg {money(r.spent / txs.length, { compact: true })}
                            </p>
                            {isOpen || txs.length <= 12 ? txs.slice(0, 12).map((t) => <TxRow key={t.id} t={t} showDate hideCategory />) : null}
                            {txs.length > 12 && (
                              <Link href={`/app/transactions?cat=${encodeURIComponent(id)}&month=${ym}`} className="mx-2 mt-1 flex items-center justify-between rounded-lg px-2 py-2 text-xs font-medium text-accent-2 hover:bg-muted">
                                See all {txs.length} in Activity <ArrowRight className="size-3.5" />
                              </Link>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ---------------- Charts ---------------- */

function ChartTip({ active, payload, label, fmtLabel }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string | number; fmtLabel?: (l: string | number) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border bg-card px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-medium">{fmtLabel ? fmtLabel(label ?? "") : label}</p>
      {payload.filter((p) => p.value != null).map((p) => (
        <p key={p.name} className="flex items-center gap-2 tabular text-muted-foreground">
          <span className="size-2 rounded-full" style={{ background: p.color }} />
          {p.name}: <span className="font-medium text-foreground">{money(p.value, { compact: true })}</span>
        </p>
      ))}
    </div>
  );
}

function PaceChart({ ym, budget }: { ym: string; budget: number }) {
  const { transactions } = useStore();
  const c = useSeries();
  const data = monthlyPace(transactions, ym, budget);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Monthly spending overview</CardTitle>
        {budget > 0 && <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className="h-0.5 w-4 border-t-2 border-dashed" style={{ borderColor: c.pace }} /> Even pace to budget</span>}
      </CardHeader>
      <CardContent className="h-60 pt-3">
        <ResponsiveContainer>
          <AreaChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
            <defs>
              <linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={c.expense} stopOpacity={0.28} />
                <stop offset="1" stopColor={c.expense} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={c.grid} />
            <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: c.axis, fontSize: 11 }} interval={6} />
            <YAxis tickLine={false} axisLine={false} tick={{ fill: c.axis, fontSize: 11 }} width={44} tickFormatter={(v) => (areAmountsHidden() ? "" : v >= 1000 ? `${Math.round(v / 1000)}k` : v)} />
            <Tooltip content={<ChartTip fmtLabel={(l) => `Day ${l}`} />} cursor={{ stroke: c.axis, strokeDasharray: "3 3" }} />
            {budget > 0 && <Line type="linear" dataKey="pace" name="Pace" stroke={c.pace} strokeDasharray="4 4" strokeWidth={2} dot={false} isAnimationActive={false} />}
            <Area animationDuration={500} animationEasing="ease-out" type="monotone" dataKey="spent" name="Spent" stroke={c.expense} strokeWidth={2} fill="url(#spendFill)" connectNulls={false} activeDot={{ r: 4, strokeWidth: 2, stroke: c.surface }} />
          </AreaChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

function HistoryChart() {
  const { transactions } = useStore();
  const c = useSeries();
  const data = monthHistory(transactions, 6).map((m) => ({ ...m, label: monthLabel(m.ym, true).split(" ")[0] }));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Income vs. expenses · 6 months</CardTitle>
        <div className="flex gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm" style={{ background: c.income }} />Income</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm" style={{ background: c.expense }} />Expenses</span>
        </div>
      </CardHeader>
      <CardContent className="h-60 pt-3">
        <ResponsiveContainer>
          <BarChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 0 }} barGap={2}>
            <CartesianGrid vertical={false} stroke={c.grid} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: c.axis, fontSize: 11 }} />
            <YAxis tickLine={false} axisLine={false} tick={{ fill: c.axis, fontSize: 11 }} width={44} tickFormatter={(v) => (areAmountsHidden() ? "" : v >= 1000 ? `${Math.round(v / 1000)}k` : v)} />
            <Tooltip content={<ChartTip />} cursor={{ fill: c.grid }} />
            <Bar animationDuration={450} animationEasing="ease-out" dataKey="income" name="Income" fill={c.income} radius={[4, 4, 0, 0]} maxBarSize={18} />
            <Bar animationDuration={450} animationEasing="ease-out" dataKey="expenses" name="Expenses" fill={c.expense} radius={[4, 4, 0, 0]} maxBarSize={18} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
