"use client";
import * as React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, ChevronLeft, ChevronRight, CircleAlert, PenLine, TrendingDown, TrendingUp, Wallet, PiggyBank } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useStore } from "@/components/app/store";
import { Delta, TxRow, useSeries } from "@/components/app/bits";
import { InsightCard } from "@/components/app/insight";
import { CatIcon } from "@/components/app/cat-icon";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress, Segmented, Empty } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { buildInsights, currentPeriod, limitStatus, monthHistory, monthlyPace, spendByCategory, stats } from "@/lib/finance";
import { addDays, cn, money, monthLabel, prettyDate, todayHK } from "@/lib/utils";

export default function Dashboard() {
  const { profile, categories, transactions, openComposer } = useStore();
  const [kind, setKind] = React.useState<"week" | "month">("month");
  const [offset, setOffset] = React.useState(0);
  const period = currentPeriod(kind, offset);
  const prev = currentPeriod(kind, offset - 1);
  const s = stats(transactions, profile, categories, period);
  // compare like-for-like: the same number of elapsed days in the previous period
  const elapsed = offset === 0 ? Math.round((Date.parse(todayHK()) - Date.parse(period.start)) / 86400000) : 99;
  const prevCut = { ...prev, end: addDays(prev.start, elapsed) < prev.end ? addDays(prev.start, elapsed) : prev.end };
  const p = stats(transactions, profile, categories, prevCut);
  const rows = spendByCategory(transactions, categories, period).filter((r) => r.spent > 0 || r.limit);
  const insights = offset === 0 ? buildInsights(transactions, categories, profile) : [];
  const recent = transactions.slice(0, 7);
  const today = todayHK();
  const loggedToday = transactions.some((t) => t.date === today);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Hong_Kong", hour: "numeric", hour12: false }).format(new Date()));
  const greeting = hour < 5 ? "Late night" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const name = profile?.display_name?.split(" ")[0];

  const periodLabel =
    kind === "month" ? monthLabel(period.label) : `${prettyDate(period.start).replace(/^(Today|Yesterday)$/, period.start)} – ${prettyDate(period.end).replace(/^(Today|Yesterday)$/, period.end)}`;

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="rise">
          <p className="text-sm text-muted-foreground">{greeting}{name ? `, ${name}` : ""}</p>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{offset === 0 ? (kind === "month" ? "This month" : "This week") : periodLabel}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Segmented value={kind} onChange={(v) => { setKind(v); setOffset(0); }} options={[{ value: "week", label: "Week" }, { value: "month", label: "Month" }]} />
          <div className="flex rounded-xl bg-muted p-1">
            <button onClick={() => setOffset(offset - 1)} className="grid size-8 place-items-center rounded-lg hover:bg-card" aria-label="Previous period"><ChevronLeft className="size-4" /></button>
            <button onClick={() => setOffset(Math.min(0, offset + 1))} disabled={offset === 0} className="grid size-8 place-items-center rounded-lg hover:bg-card disabled:opacity-30" aria-label="Next period"><ChevronRight className="size-4" /></button>
          </div>
        </div>
      </div>

      {offset === 0 && !loggedToday && hour >= 17 && (
        <button onClick={() => openComposer()} className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-accent-2/50 bg-accent-2/5 p-4 text-left transition hover:bg-accent-2/10">
          <PenLine className="size-5 text-accent-2" />
          <div className="flex-1">
            <p className="text-sm font-medium">Nothing logged today yet</p>
            <p className="text-xs text-muted-foreground">Octopus rides, lunch, that bubble tea? Takes 5 seconds.</p>
          </div>
          <ArrowRight className="size-4 text-muted-foreground" />
        </button>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={kind === "month" ? "Monthly income" : "Income"} value={money(s.income, { compact: true })} icon={<TrendingUp className="size-4" />} delta={<Delta now={s.income} prev={p.income} />} />
        <Stat label="Total expenses" value={money(s.expenses, { compact: true })} icon={<TrendingDown className="size-4" />} delta={<Delta now={s.expenses} prev={p.expenses} invert />} />
        <Stat
          label="Remaining budget"
          value={s.budget ? money(s.remaining, { compact: true }) : "—"}
          icon={<Wallet className="size-4" />}
          tone={s.budget && s.remaining < 0 ? "danger" : undefined}
          foot={s.budget ? <Progress value={(s.expenses / s.budget) * 100} tone={limitStatus(s.expenses, s.budget)} className="mt-2 h-1.5" /> : <Link href="/app/budgets" className="text-xs text-accent-2">Set a budget →</Link>}
        />
        <Stat
          label="Savings rate"
          value={s.savingsRate == null ? "—" : `${Math.round(s.savingsRate * 100)}%`}
          icon={<PiggyBank className="size-4" />}
          tone={s.savingsRate != null && s.savingsRate < 0 ? "danger" : undefined}
          foot={<span className="text-xs text-muted-foreground">{s.income ? `${money(s.income - s.expenses, { compact: true })} kept` : "Log income to see this"}</span>}
        />
      </div>

      {insights.length > 0 && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {insights.slice(0, 4).map((i) => <InsightCard key={i.id} i={i} />)}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Spending vs. category limits</CardTitle>
            <Link href="/app/budgets" className="text-xs text-muted-foreground hover:text-foreground">Edit limits</Link>
          </CardHeader>
          <CardContent className="space-y-3.5">
            {rows.length === 0 ? (
              <Empty title="No spending yet" icon={<Wallet className="size-5" />}>Tap the glowing + to add your first expense.</Empty>
            ) : (
              rows.slice(0, 8).map((r) => {
                const limit = r.limit ? (kind === "week" ? (r.limit * 7) / 30.4 : r.limit) : null;
                const st = limitStatus(r.spent, limit);
                const max = Math.max(r.spent, limit ?? 0, 1);
                return (
                  <div key={r.category.id} className="group">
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
                        {limit ? ` / ${money(limit, { compact: true })}` : ""}
                      </span>
                    </div>
                    <div className="relative mt-1.5 h-2 rounded-full bg-muted" title={limit ? `${Math.round((r.spent / limit) * 100)}% of limit` : "No limit set"}>
                      <div
                        className={cn("absolute inset-y-0 left-0 rounded-full transition-[width] duration-700", st === "over" ? "bg-danger" : st === "warn" ? "bg-warning" : "")}
                        style={{ width: `${(r.spent / max) * 100}%`, background: st === "ok" ? r.category.color : undefined }}
                      />
                      {limit && <div className="absolute -top-1 h-4 w-0.5 rounded bg-foreground/70" style={{ left: `calc(${(limit / max) * 100}% - 1px)` }} aria-hidden />}
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recent transactions</CardTitle>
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
        {kind === "month" ? <PaceChart ym={period.label} budget={s.budget} /> : <WeekChart start={period.start} />}
        <HistoryChart />
      </div>
    </div>
  );
}

function Stat({ label, value, icon, delta, foot, tone }: { label: string; value: string; icon: React.ReactNode; delta?: React.ReactNode; foot?: React.ReactNode; tone?: "danger" }) {
  return (
    <Card className="rise p-4">
      <div className="flex items-center justify-between text-muted-foreground">
        <span className="text-xs font-medium">{label}</span>
        <span className="grid size-7 place-items-center rounded-lg bg-muted">{icon}</span>
      </div>
      <p className={cn("mt-2 text-[22px] font-semibold tracking-tight tabular md:text-2xl", tone === "danger" && "text-danger")}>{value}</p>
      <div className="mt-0.5 min-h-5">{foot ?? delta}</div>
      {foot && delta ? <div>{delta}</div> : null}
    </Card>
  );
}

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
            <YAxis tickLine={false} axisLine={false} tick={{ fill: c.axis, fontSize: 11 }} width={44} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)} />
            <Tooltip content={<ChartTip fmtLabel={(l) => `Day ${l}`} />} cursor={{ stroke: c.axis, strokeDasharray: "3 3" }} />
            {budget > 0 && <Line type="linear" dataKey="pace" name="Pace" stroke={c.pace} strokeDasharray="4 4" strokeWidth={2} dot={false} isAnimationActive={false} />}
            <Area type="monotone" dataKey="spent" name="Spent" stroke={c.expense} strokeWidth={2} fill="url(#spendFill)" connectNulls={false} activeDot={{ r: 4, strokeWidth: 2, stroke: c.surface }} />
          </AreaChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

function WeekChart({ start }: { start: string }) {
  const { transactions } = useStore();
  const c = useSeries();
  const data = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(start, i);
    return {
      d: new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }),
      spent: transactions.filter((t) => t.type === "expense" && t.date === d).reduce((s, t) => s + t.amount, 0),
    };
  });
  return (
    <Card>
      <CardHeader><CardTitle>Daily spending</CardTitle></CardHeader>
      <CardContent className="h-60 pt-3">
        <ResponsiveContainer>
          <BarChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={c.grid} />
            <XAxis dataKey="d" tickLine={false} axisLine={false} tick={{ fill: c.axis, fontSize: 11 }} />
            <YAxis tickLine={false} axisLine={false} tick={{ fill: c.axis, fontSize: 11 }} width={44} />
            <Tooltip content={<ChartTip />} cursor={{ fill: c.grid }} />
            <Bar dataKey="spent" name="Spent" fill={c.expense} radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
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
            <YAxis tickLine={false} axisLine={false} tick={{ fill: c.axis, fontSize: 11 }} width={44} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)} />
            <Tooltip content={<ChartTip />} cursor={{ fill: c.grid }} />
            <Bar dataKey="income" name="Income" fill={c.income} radius={[4, 4, 0, 0]} maxBarSize={18} />
            <Bar dataKey="expenses" name="Expenses" fill={c.expense} radius={[4, 4, 0, 0]} maxBarSize={18} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
