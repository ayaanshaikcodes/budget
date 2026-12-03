import type { Account, Category, Profile, Transaction } from "./types";
import { addDays, daysInMonth, money, monthKey, shiftMonth, today as getToday, weekStart } from "./utils";

export type Period = { kind: "week" | "month"; start: string; end: string; label: string };

export function currentPeriod(kind: "week" | "month", offset = 0): Period {
  const today = getToday();
  if (kind === "month") {
    const ym = shiftMonth(monthKey(today), offset);
    const start = ym + "-01";
    const end = ym + "-" + String(daysInMonth(ym)).padStart(2, "0");
    return { kind, start, end, label: ym };
  }
  const start = addDays(weekStart(today), offset * 7);
  return { kind, start, end: addDays(start, 6), label: start };
}

export const inPeriod = (t: Transaction, p: { start: string; end: string }) => t.date >= p.start && t.date <= p.end;

export function sumBy(txs: Transaction[], type: Transaction["type"]) {
  return txs.reduce((s, t) => (t.type === type ? s + Number(t.amount) : s), 0);
}

export function periodBudget(profile: Profile | null, categories: Category[], p: Period) {
  const catTotal = categories.filter((c) => c.type === "expense" && !c.archived).reduce((s, c) => s + (Number(c.monthly_limit) || 0), 0);
  const monthly = Number(profile?.monthly_budget) || catTotal || 0;
  if (p.kind === "month") return monthly;
  return (monthly / daysInMonth(monthKey(p.start))) * 7;
}

export function stats(txs: Transaction[], profile: Profile | null, categories: Category[], p: Period) {
  const inP = txs.filter((t) => inPeriod(t, p));
  const income = sumBy(inP, "income");
  const expenses = sumBy(inP, "expense");
  const budget = periodBudget(profile, categories, p);
  const remaining = budget - expenses;
  const savingsRate = income > 0 ? (income - expenses) / income : null;
  return { income, expenses, budget, remaining, savingsRate, count: inP.length };
}

export function spendByCategory(txs: Transaction[], categories: Category[], p: { start: string; end: string }) {
  const map = new Map<string, number>();
  for (const t of txs) {
    if (t.type !== "expense" || !inPeriod(t, p)) continue;
    const k = t.category_id ?? "uncategorised";
    map.set(k, (map.get(k) ?? 0) + Number(t.amount));
  }
  return categories
    .filter((c) => c.type === "expense" && (!c.archived || map.has(c.id)))
    .map((c) => ({ category: c, spent: map.get(c.id) ?? 0, limit: c.monthly_limit ? Number(c.monthly_limit) : null }))
    .concat(map.has("uncategorised") ? [{ category: { id: "uncategorised", name: "Uncategorised", type: "expense", icon: "circle-help", color: "#94a3b8", monthly_limit: null, essential: false, archived: false, sort: 99 }, spent: map.get("uncategorised")!, limit: null }] : [])
    .sort((a, b) => b.spent - a.spent);
}

export type LimitStatus = "ok" | "warn" | "over";
export function limitStatus(spent: number, limit: number | null): LimitStatus {
  if (!limit) return "ok";
  if (spent >= limit) return "over";
  if (spent >= limit * 0.8) return "warn";
  return "ok";
}

/** Daily cumulative spend for the month vs an even pace line. */
export function monthlyPace(txs: Transaction[], ym: string, budget: number) {
  const days = daysInMonth(ym);
  const today = getToday();
  const daily = new Array(days).fill(0);
  for (const t of txs) if (t.type === "expense" && monthKey(t.date) === ym) daily[Number(t.date.slice(8, 10)) - 1] += Number(t.amount);
  let cum = 0;
  return daily.map((d, i) => {
    const date = `${ym}-${String(i + 1).padStart(2, "0")}`;
    cum += d;
    return { day: i + 1, spent: date <= today ? Math.round(cum) : null, pace: budget ? Math.round((budget / days) * (i + 1)) : null };
  });
}

export function monthHistory(txs: Transaction[], months = 6) {
  const now = monthKey(getToday());
  return Array.from({ length: months }, (_, i) => {
    const ym = shiftMonth(now, i - months + 1);
    const m = txs.filter((t) => monthKey(t.date) === ym);
    return { ym, income: sumBy(m, "income"), expenses: sumBy(m, "expense") };
  });
}

/** Balance per account. Child payment methods (e.g. a debit card) roll into their parent account. */
export function accountBalances(accounts: Account[], txs: Transaction[]) {
  const flow = new Map<string, number>();
  const add = (id: string, v: number) => flow.set(id, (flow.get(id) ?? 0) + v);
  for (const t of txs) {
    const a = Number(t.amount);
    if (t.type === "income") add(t.account_id, a);
    else if (t.type === "expense") add(t.account_id, -a);
    else if (t.to_account_id) {
      add(t.account_id, -a);
      add(t.to_account_id, a);
    }
  }
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const rootOf = (a: Account): Account => {
    let cur = a;
    const seen = new Set<string>();
    while (cur.parent_id && byId.has(cur.parent_id) && !seen.has(cur.id)) {
      seen.add(cur.id);
      cur = byId.get(cur.parent_id)!;
    }
    return cur;
  };
  const balance = new Map<string, number>();
  for (const a of accounts) balance.set(a.id, 0);
  for (const a of accounts) {
    const r = rootOf(a);
    balance.set(r.id, (balance.get(r.id) ?? 0) + Number(a.opening_balance) + (flow.get(a.id) ?? 0));
  }
  return { balance, rootOf, ownFlow: flow };
}

/* ---------------- Category suggestions ---------------- */

const KEYWORDS: [RegExp, string][] = [
  [/\b(mtr|kmb|citybus|ctb|lwb|nwfb|bus|minibus|ferry|star ferry|tram|taxi|uber|港鐵|巴士|的士|octopus.*(mtr|bus))\b/i, "Transport"],
  [/(wellcome|惠康|parknshop|百佳|fusion|taste|market place|aeon|yata|一田|759|donki|don don|jasons|city'?super|u select)/i, "Groceries"],
  [/(mcdonald|kfc|starbucks|pacific coffee|café de coral|cafe de coral|大家樂|fairwood|大快活|maxim|美心|tamjai|譚仔|yoshinoya|subway|pizza|deliveroo|foodpanda|keeta|restaurant|cafe|coffee|bakery|tea|茶餐廳|7-?eleven|circle ?k|ok便利店|mixue|heytea|bubble)/i, "Food & Dining"],
  [/(netflix|spotify|icloud|apple\.com|apple music|youtube|disney|chatgpt|openai|claude|anthropic|notion|adobe|canva|github|google storage|patreon)/i, "Subscriptions"],
  [/(watsons|屈臣氏|mannings|萬寧|sasa|barber|salon|hair)/i, "Personal Care"],
  [/(hku|university|tuition|course|udemy|coursera|book|commercial press|eslite)/i, "Education"],
  [/(clp|hk electric|towngas|煤氣|hkbn|csl|smartone|3hk|china mobile|cmhk|water supplies|電費|rent|management fee)/i, "Bills & Utilities"],
  [/(uniqlo|ikea|hktvmall|taobao|淘寶|amazon|zara|h&m|muji|apple store|fortress|豐澤|broadway|百老匯|shein|decathlon)/i, "Shopping"],
  [/(cinema|mcl|emperor cinema|uA cinema|steam|playstation|nintendo|ticket|klook|karaoke|neway|bowling)/i, "Entertainment"],
  [/(gym|fitness|pure|anytime|snap fitness|clinic|pharmacy|hospital|doctor|dental|physio|sport)/i, "Health & Fitness"],
  [/(cathay|hk express|airline|hotel|airbnb|booking\.com|agoda|trip\.com|expedia)/i, "Travel"],
];

export function suggestCategory(description: string, type: "income" | "expense", categories: Category[], history: Transaction[]): Category | null {
  const d = description.trim().toLowerCase();
  if (!d) return null;
  const pool = categories.filter((c) => c.type === type && !c.archived);
  // 1) learn from your own history (exact, then prefix)
  const hit =
    history.find((t) => t.type === type && t.category_id && t.description.toLowerCase() === d) ??
    (d.length >= 3 ? history.find((t) => t.type === type && t.category_id && t.description.toLowerCase().startsWith(d)) : undefined);
  if (hit) {
    const c = pool.find((c) => c.id === hit.category_id);
    if (c) return c;
  }
  if (type === "income") {
    if (/(allowance|parent|mum|mom|dad|零用)/i.test(d)) return pool.find((c) => c.name === "Allowance") ?? null;
    if (/(salary|payroll|薪)/i.test(d)) return pool.find((c) => c.name === "Salary") ?? null;
    if (/(tutor|part.?time|shift|ta\b|hourly)/i.test(d)) return pool.find((c) => c.name === "Part-time Job") ?? null;
    return null;
  }
  for (const [re, name] of KEYWORDS) if (re.test(d)) return pool.find((c) => c.name === name) ?? null;
  return null;
}

/** Most-used values (by recent frequency) for quick chips. */
export function frequent<T extends string>(values: (T | null | undefined)[], n = 4): T[] {
  const counts = new Map<T, number>();
  values.slice(0, 200).forEach((v, i) => {
    if (!v) return;
    counts.set(v, (counts.get(v) ?? 0) + 1 + (200 - i) / 400); // slight recency bias
  });
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([v]) => v);
}

/* ---------------- Insights ---------------- */

export type Insight = { id: string; tone: "warn" | "danger" | "info" | "good"; title: string; body: string; saving?: number };

export function buildInsights(txs: Transaction[], categories: Category[], profile: Profile | null): Insight[] {
  const out: Insight[] = [];
  const now = monthKey(getToday());
  const today = getToday();
  const dayOfMonth = Number(today.slice(8, 10));
  const dim = daysInMonth(now);
  const catById = new Map(categories.map((c) => [c.id, c]));
  const expenses = txs.filter((t) => t.type === "expense");
  const thisMonth = expenses.filter((t) => monthKey(t.date) === now);
  const prevMonths = [1, 2, 3].map((i) => shiftMonth(now, -i));

  // 1) limits
  for (const row of spendByCategory(txs, categories, { start: now + "-01", end: now + "-31" })) {
    const st = limitStatus(row.spent, row.limit);
    if (st === "over") out.push({ id: "over-" + row.category.id, tone: "danger", title: `${row.category.name} is over its limit`, body: `${fmt(row.spent)} spent of ${fmt(row.limit!)} — ${fmt(row.spent - row.limit!)} over.` });
    else if (st === "warn") out.push({ id: "warn-" + row.category.id, tone: "warn", title: `${row.category.name} at ${Math.round((row.spent / row.limit!) * 100)}% of limit`, body: `${fmt(row.limit! - row.spent)} left for the rest of the month (${dim - dayOfMonth} days).` });
  }

  // 2) categories running hot vs 3-month average (non-essential)
  for (const c of categories.filter((c) => c.type === "expense" && !c.essential)) {
    const avg = prevMonths.map((m) => expenses.filter((t) => t.category_id === c.id && monthKey(t.date) === m).reduce((s, t) => s + Number(t.amount), 0)).reduce((a, b) => a + b, 0) / 3;
    const cur = thisMonth.filter((t) => t.category_id === c.id).reduce((s, t) => s + Number(t.amount), 0);
    const projected = (cur / Math.max(dayOfMonth, 1)) * dim;
    if (avg > 100 && projected > avg * 1.25 && dayOfMonth >= 7) {
      out.push({ id: "hot-" + c.id, tone: "warn", title: `${c.name} is trending ${Math.round((projected / avg - 1) * 100)}% above normal`, body: `On pace for ${fmt(projected)} vs your 3-month average of ${fmt(avg)}.`, saving: projected - avg });
    }
  }

  // 3) frequent small buys ("latte factor") in non-essential categories
  const merchants = new Map<string, { n: number; total: number }>();
  for (const t of thisMonth) {
    const c = t.category_id ? catById.get(t.category_id) : undefined;
    if (c?.essential || Number(t.amount) > 150 || !t.description) continue;
    const k = t.description.trim();
    const m = merchants.get(k) ?? { n: 0, total: 0 };
    m.n++;
    m.total += Number(t.amount);
    merchants.set(k, m);
  }
  [...merchants.entries()]
    .filter(([, m]) => m.n >= 4)
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, 2)
    .forEach(([name, m]) => out.push({ id: "freq-" + name, tone: "info", title: `${m.n}× at ${name} this month`, body: `${fmt(m.total)} in small purchases. Halving them saves about ${fmt(m.total / 2)} a month.`, saving: m.total / 2 }));

  // 4) recurring subscriptions
  const subCat = categories.find((c) => c.name === "Subscriptions" && c.type === "expense");
  if (subCat) {
    const seen = new Map<string, Set<string>>();
    const amt = new Map<string, number>();
    for (const t of expenses.filter((t) => t.category_id === subCat.id)) {
      const k = t.description.trim().toLowerCase();
      if (!seen.has(k)) seen.set(k, new Set());
      seen.get(k)!.add(monthKey(t.date));
      if (!amt.has(k)) amt.set(k, Number(t.amount));
    }
    const recurring = [...seen.entries()].filter(([, m]) => m.size >= 2);
    if (recurring.length) {
      const monthly = recurring.reduce((s, [k]) => s + (amt.get(k) ?? 0), 0);
      out.push({ id: "subs", tone: "info", title: `${recurring.length} recurring subscription${recurring.length > 1 ? "s" : ""}`, body: `About ${fmt(monthly)}/month (${fmt(monthly * 12)}/year). Cancel one you don't use.` });
    }
  }

  // 5) overall pace
  const spent = thisMonth.reduce((s, t) => s + Number(t.amount), 0);
  const budget = Number(profile?.monthly_budget) || 0;
  if (budget && dayOfMonth >= 5) {
    const projected = (spent / dayOfMonth) * dim;
    if (projected > budget * 1.05) out.push({ id: "pace", tone: "warn", title: "On pace to overspend this month", body: `Projected ${fmt(projected)} vs budget ${fmt(budget)}. Aim for ${fmt(Math.max(0, (budget - spent) / Math.max(1, dim - dayOfMonth)))}/day from here.` });
    else if (spent < (budget / dim) * dayOfMonth * 0.85) out.push({ id: "pace-good", tone: "good", title: "You're under pace — nice", body: `${fmt(spent)} spent so far vs ${fmt((budget / dim) * dayOfMonth)} expected by today.` });
  }

  return out;
}

function fmt(n: number) {
  return money(n, { compact: true });
}

/* ---------------- Free to spend ---------------- */

export type UpcomingBill = { description: string; amount: number; categoryId: string | null; expectedDay: number };

/**
 * Recurring bills/subscriptions paid in at least two of the last three months
 * (or last month only, if it's a Subscriptions/Bills category) that haven't been paid yet this month.
 */
export function upcomingBills(txs: Transaction[], categories: Category[], ym = monthKey(getToday())): UpcomingBill[] {
  const billCats = new Set(categories.filter((c) => c.type === "expense" && (c.name === "Subscriptions" || c.name === "Bills & Utilities")).map((c) => c.id));
  const prev = [1, 2, 3].map((i) => shiftMonth(ym, -i));
  const byKey = new Map<string, { months: Set<string>; last: Transaction }>();
  for (const t of txs) {
    if (t.type !== "expense" || !t.description) continue;
    const m = monthKey(t.date);
    if (!prev.includes(m) && m !== ym) continue;
    const isBillCat = t.category_id ? billCats.has(t.category_id) : false;
    if (!isBillCat) continue;
    const k = t.description.trim().toLowerCase();
    const e = byKey.get(k) ?? { months: new Set<string>(), last: t };
    e.months.add(m);
    if (t.date > e.last.date) e.last = t;
    byKey.set(k, e);
  }
  const out: UpcomingBill[] = [];
  for (const [, e] of byKey) {
    if (e.months.has(ym)) continue; // already paid this month
    const seenBefore = prev.filter((m) => e.months.has(m)).length;
    if (seenBefore < 1 || !e.months.has(prev[0]) && seenBefore < 2) continue;
    out.push({ description: e.last.description, amount: Number(e.last.amount), categoryId: e.last.category_id, expectedDay: Number(e.last.date.slice(8, 10)) });
  }
  return out.sort((a, b) => a.expectedDay - b.expectedDay);
}

export type FreeToSpend = {
  free: number;
  perDay: number;
  daysLeft: number;
  base: number;
  baseKind: "income" | "budget" | "none";
  savings: number;
  spent: number;
  bills: UpcomingBill[];
  billsTotal: number;
};

/** What's genuinely free this month: income (or budget) − savings goal − spent − bills still to come. */
export function freeToSpend(txs: Transaction[], categories: Category[], profile: Profile | null): FreeToSpend {
  const today = getToday();
  const ym = monthKey(today);
  const inMonth = txs.filter((t) => monthKey(t.date) === ym);
  const income = sumBy(inMonth, "income");
  const spent = sumBy(inMonth, "expense");
  const budget = Number(profile?.monthly_budget) || categories.filter((c) => c.type === "expense").reduce((s, c) => s + (Number(c.monthly_limit) || 0), 0);
  const baseKind: FreeToSpend["baseKind"] = income > 0 ? "income" : budget > 0 ? "budget" : "none";
  const base = baseKind === "income" ? income : baseKind === "budget" ? budget : 0;
  // a savings goal only comes out of income (a budget already excludes savings)
  const savings = baseKind === "income" ? Number(profile?.savings_goal_monthly) || 0 : 0;
  const bills = upcomingBills(txs, categories, ym);
  const billsTotal = bills.reduce((s, b) => s + b.amount, 0);
  const free = base - savings - spent - billsTotal;
  const daysLeft = Math.max(1, daysInMonth(ym) - Number(today.slice(8, 10)) + 1);
  return { free, perDay: free / daysLeft, daysLeft, base, baseKind, savings, spent, bills, billsTotal };
}
