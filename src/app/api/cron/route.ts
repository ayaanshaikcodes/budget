import { NextResponse, type NextRequest } from "next/server";
import { createAnonClient } from "@/lib/supabase/server";
import { sendPush, type PushPayload, type Sub } from "@/lib/push";

type Row = {
  user_id: string;
  currency: string;
  dow: number;
  dom: number;
  notify_daily: boolean; notify_weekly: boolean; notify_monthly: boolean; notify_budget: boolean;
  today_count: number; today_spend: number; week_spend: number; prev_week_spend: number;
  month_spend: number; last_month_spend: number; last_month_income: number;
  over_limits: { name: string; spent: number; limit: number }[];
  subs: Sub[] | null;
};

function formatter(currency: string) {
  let f: Intl.NumberFormat;
  try {
    f = new Intl.NumberFormat("en", { style: "currency", currency: currency || "HKD", maximumFractionDigits: 0, minimumFractionDigits: 0 });
  } catch {
    f = new Intl.NumberFormat("en", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  }
  return (n: number) => f.format(Math.round(Number(n)));
}

/**
 * Called every hour by a Supabase pg_cron job. Only users whose local time is
 * 9 PM right now are returned by `cron_digest`, so everyone gets the nightly
 * check-in at 9 PM in their own time zone.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }
  const supabase = createAnonClient();
  const { data, error } = await supabase.rpc("cron_digest", { p_secret: secret });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const { users } = data as { users: Row[] };

  let sent = 0;
  for (const u of users) {
    if (!u.subs?.length) continue;
    const hk = formatter(u.currency);
    const { dow, dom } = u;
    const msgs: PushPayload[] = [];
    if (u.notify_daily) {
      const over = u.notify_budget ? u.over_limits : [];
      const limitLine = over.length ? ` ⚠️ ${over.map((o) => `${o.name} ${Math.round((o.spent / o.limit) * 100)}%`).join(", ")}.` : "";
      msgs.push(
        Number(u.today_count) === 0
          ? { title: "Logged today's spending?", body: `Nothing logged yet today. Commute, food, top-ups — takes a few seconds.${limitLine}`, url: "/app?add=1", tag: "daily" }
          : { title: "Anything else to log?", body: `${hk(u.today_spend)} across ${u.today_count} transaction${Number(u.today_count) === 1 ? "" : "s"} today. Month so far: ${hk(u.month_spend)}.${limitLine}`, url: "/app?add=1", tag: "daily" },
      );
    } else if (u.notify_budget && u.over_limits.length) {
      msgs.push({ title: "Budget check", body: u.over_limits.map((o) => `${o.name}: ${hk(o.spent)} of ${hk(o.limit)}`).join(" · "), url: "/app/budgets", tag: "budget" });
    }
    if (u.notify_weekly && Number(dow) === 7) {
      const prev = Number(u.prev_week_spend);
      const diff = prev ? Math.round(((Number(u.week_spend) - prev) / prev) * 100) : null;
      msgs.push({ title: "Your week in money", body: `You spent ${hk(u.week_spend)} this week${diff !== null ? ` (${diff >= 0 ? "▲" : "▼"} ${Math.abs(diff)}% vs last week)` : ""}.`, url: "/app", tag: "weekly" });
    }
    if (u.notify_monthly && Number(dom) === 1) {
      const saved = Number(u.last_month_income) - Number(u.last_month_spend);
      msgs.push({ title: "Last month, wrapped", body: `Spent ${hk(u.last_month_spend)}, earned ${hk(u.last_month_income)}, ${saved >= 0 ? "saved " + hk(saved) : "overspent " + hk(-saved)}.`, url: "/app/budgets", tag: "monthly" });
    }
    for (const m of msgs) {
      const gone = await sendPush(u.subs, m);
      sent += u.subs.length - gone.length;
      for (const g of gone) await supabase.rpc("cron_remove_subscription", { p_secret: secret, p_endpoint: g });
    }
  }
  return NextResponse.json({ ok: true, users: users.length, sent });
}
