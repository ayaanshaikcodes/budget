"use client";
import * as React from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import type { Account, Category, NewTransaction, Profile, SavingsGoal, Transaction } from "@/lib/types";
import { limitStatus, spendByCategory } from "@/lib/finance";
import { monthKey, money, setAmountsHidden, setMoneyConfig, today } from "@/lib/utils";
import { regionByCode } from "@/lib/regions";

type Store = {
  ready: boolean;
  userId: string | null;
  email: string | null;
  profile: Profile | null;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  goals: SavingsGoal[];
  refresh: () => Promise<void>;
  addTransaction: (t: NewTransaction) => Promise<Transaction | null>;
  addTransactions: (t: NewTransaction[]) => Promise<number>;
  updateTransaction: (id: string, patch: Partial<NewTransaction>) => Promise<boolean>;
  deleteTransaction: (id: string) => Promise<void>;
  saveAccount: (a: Partial<Account> & { name: string; kind: Account["kind"] }) => Promise<Account | null>;
  deleteAccount: (id: string) => Promise<void>;
  saveCategory: (c: Partial<Category> & { name: string; type: Category["type"] }) => Promise<Category | null>;
  deleteCategory: (id: string) => Promise<void>;
  updateProfile: (patch: Partial<Profile>) => Promise<void>;
  saveGoal: (g: Partial<SavingsGoal> & { name: string; target_amount: number }) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  pendingTaps: PendingTap[];
  resolvePendingTap: (id: string, amount: number) => Promise<boolean>;
  dismissPendingTap: (id: string) => Promise<void>;
  hideAmounts: boolean;
  toggleHideAmounts: () => void;
  // composer
  composer: { open: boolean; editing: Transaction | null; prefill: Partial<NewTransaction> | null };
  openComposer: (opts?: { editing?: Transaction; prefill?: Partial<NewTransaction> }) => void;
  closeComposer: () => void;
};

const Ctx = React.createContext<Store | null>(null);
export function useStore() {
  const s = React.useContext(Ctx);
  if (!s) throw new Error("useStore outside provider");
  return s;
}

const num = <T extends object>(row: T, keys: (keyof T)[]) => {
  const r = { ...row };
  for (const k of keys) if (r[k] != null) (r as Record<keyof T, unknown>)[k] = Number(r[k]);
  return r;
};
const normTx = (t: Transaction) => num(t, ["amount"]);
const normAcc = (a: Account) => num(a, ["opening_balance"]);
const normCat = (c: Category) => num(c, ["monthly_limit"]);
const normProfile = (p: Profile) => {
  const r = num(p, ["monthly_budget", "monthly_income", "savings_goal_monthly"]);
  // apply the user's currency / time zone before anything renders with it
  setMoneyConfig({ currency: r.currency, timezone: r.timezone, locale: regionByCode(r.region)?.locale ?? "en" });
  return r;
};
const normGoal = (g: SavingsGoal) => num(g, ["target_amount", "saved_amount"]);
const sortTx = (a: Transaction, b: Transaction) => (a.date === b.date ? b.created_at.localeCompare(a.created_at) : b.date.localeCompare(a.date));

export type PendingTap = { id: string; card: string; merchant: string; account_id: string | null; tapped_at: string; taps: number };

type CachedData = { profile: Profile | null; accounts: Account[]; categories: Category[]; goals: SavingsGoal[]; transactions: Transaction[] };
const CACHE_PREFIX = "budget:cache:v1:";

function readCache(uid: string): CachedData | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + uid);
    return raw ? (JSON.parse(raw) as CachedData) : null;
  } catch {
    return null;
  }
}
function writeCache(uid: string, d: CachedData) {
  try {
    localStorage.setItem(CACHE_PREFIX + uid, JSON.stringify({ ...d, transactions: d.transactions.slice(0, 3000) }));
  } catch {
    /* storage full or unavailable: the app still works, just without instant open */
  }
}
/** Remove every cached copy of financial data from this device (used on sign-out). */
export function clearCache() {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith(CACHE_PREFIX)).forEach((k) => localStorage.removeItem(k));
  } catch {}
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const supabase = React.useMemo(() => createClient(), []);
  const [ready, setReady] = React.useState(false);
  const [userId, setUserId] = React.useState<string | null>(null);
  const [email, setEmail] = React.useState<string | null>(null);
  const [profile, setProfile] = React.useState<Profile | null>(null);
  const [accounts, setAccounts] = React.useState<Account[]>([]);
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [transactions, setTransactions] = React.useState<Transaction[]>([]);
  const [goals, setGoals] = React.useState<SavingsGoal[]>([]);
  const [pendingTaps, setPendingTaps] = React.useState<PendingTap[]>([]);
  const [hideAmounts, setHideAmounts] = React.useState(false);
  React.useEffect(() => {
    let v = false;
    try { v = localStorage.getItem("budget:hideAmounts") === "1"; } catch {}
    setAmountsHidden(v);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore the saved preference after hydration
    setHideAmounts(v);
  }, []);
  const toggleHideAmounts = React.useCallback(() => {
    setHideAmounts((h) => {
      const v = !h;
      setAmountsHidden(v); // formatter reads this during the re-render
      try { localStorage.setItem("budget:hideAmounts", v ? "1" : "0"); } catch {}
      return v;
    });
  }, []);
  const [composer, setComposer] = React.useState<Store["composer"]>({ open: false, editing: null, prefill: null });

  const readyRef = React.useRef(false);
  const txRef = React.useRef(transactions);
  const catRef = React.useRef(categories);
  const profileRef = React.useRef(profile);
  React.useLayoutEffect(() => {
    txRef.current = transactions;
    catRef.current = categories;
    profileRef.current = profile;
    readyRef.current = ready;
  }, [transactions, categories, profile, ready]);

  const applyData = React.useCallback((d: CachedData) => {
    setProfile(d.profile ? normProfile(d.profile) : null);
    setAccounts(d.accounts.map(normAcc));
    setCategories(d.categories.map(normCat));
    setGoals(d.goals.map(normGoal));
    setTransactions(d.transactions.map(normTx));
    setReady(true);
  }, []);

  const loading = React.useRef(false);
  const refresh = React.useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    try {
      // Session is read locally (no network); RLS on every table still enforces access server-side.
      const { data: sess } = await supabase.auth.getSession();
      const user = sess.session?.user;
      if (!user) {
        clearCache();
        window.location.assign(window.location.origin + "/login");
        return;
      }
      setUserId(user.id);
      setEmail(user.email ?? null);

      // Instant open: show the last data this device saw while fresh data loads.
      if (!readyRef.current) {
        const cached = readCache(user.id);
        if (cached) applyData(cached);
      }

      const txPage = (from: number) =>
        supabase.from("transactions").select("*").order("date", { ascending: false }).order("created_at", { ascending: false }).range(from, from + 999);
      void supabase.from("pending_taps").select("*").order("tapped_at", { ascending: false }).then((r: { data: unknown }) => setPendingTaps((r.data as PendingTap[]) ?? []));
      const [p, a, c, g, t0] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("accounts").select("*").order("sort").order("created_at"),
        supabase.from("categories").select("*").order("sort").order("created_at"),
        supabase.from("savings_goals").select("*").order("created_at"),
        txPage(0),
      ]);
      if (p.error || a.error || c.error || t0.error) {
        if (!readyRef.current) toast.error("Couldn't load your data. Check your connection and reopen the app.");
        else toast.error("Couldn't refresh — showing your last saved data.");
        setReady(true);
        return;
      }
      const all: Transaction[] = [...((t0.data as Transaction[]) ?? [])];
      for (let from = 1000; all.length === from; from += 1000) {
        const { data, error } = await txPage(from);
        if (error) break;
        all.push(...(data as Transaction[]));
      }
      const fresh: CachedData = {
        profile: (p.data as Profile) ?? null,
        accounts: (a.data as Account[]) ?? [],
        categories: (c.data as Category[]) ?? [],
        goals: (g.data as SavingsGoal[]) ?? [],
        transactions: all,
      };
      applyData(fresh);
      writeCache(user.id, fresh);
    } finally {
      loading.current = false;
    }
  }, [supabase, applyData]);

  React.useEffect(() => {
    refresh();
    // pick up transactions logged by the iPhone Shortcut while the app was in the background
    const onVis = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [refresh]);

  const checkLimit = React.useCallback((t: Transaction, before: Transaction[]) => {
    if (t.type !== "expense" || !t.category_id || monthKey(t.date) !== monthKey(today())) return;
    const cats = catRef.current;
    const ym = monthKey(t.date);
    const range = { start: ym + "-01", end: ym + "-31" };
    const prevRow = spendByCategory(before, cats, range).find((r) => r.category.id === t.category_id);
    const nextRow = spendByCategory([t, ...before], cats, range).find((r) => r.category.id === t.category_id);
    if (!nextRow?.limit || !prevRow) return;
    const was = limitStatus(prevRow.spent, prevRow.limit);
    const now = limitStatus(nextRow.spent, nextRow.limit);
    if (now === was || now === "ok") return;
    const name = nextRow.category.name;
    const title = now === "over" ? `${name} limit reached` : `${name} at ${Math.round((nextRow.spent / nextRow.limit) * 100)}%`;
    const body = now === "over" ? `${money(nextRow.spent)} of ${money(nextRow.limit)} — time to pause this category.` : `${money(nextRow.limit - nextRow.spent)} left this month.`;
    (now === "over" ? toast.error : toast.warning)(title, { description: body, duration: 6000 });
    if (profileRef.current?.notify_budget) {
      fetch("/api/push/notify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title, body, tag: "limit-" + nextRow.category.id }) }).catch(() => {});
    }
  }, []);

  const addTransaction = React.useCallback<Store["addTransaction"]>(async (t) => {
    const { data, error } = await supabase.from("transactions").insert(t).select().single();
    if (error) {
      toast.error(error.message);
      return null;
    }
    const row = normTx(data as Transaction);
    const before = txRef.current;
    setTransactions((xs) => [row, ...xs].sort(sortTx));
    checkLimit(row, before);
    return row;
  }, [supabase, checkLimit]);

  const addTransactions = React.useCallback<Store["addTransactions"]>(async (ts) => {
    let n = 0;
    for (let i = 0; i < ts.length; i += 200) {
      const batch = ts.slice(i, i + 200);
      const { data, error } = await supabase.from("transactions").insert(batch).select("id");
      if (!error) {
        n += data?.length ?? 0;
        continue;
      }
      if (error.code !== "23505") {
        toast.error(error.message);
        break;
      }
      // a row in this batch was already imported: insert one by one, skipping duplicates
      for (const row of batch) {
        const r = await supabase.from("transactions").insert(row).select("id");
        if (!r.error) n++;
        else if (r.error.code !== "23505") {
          toast.error(r.error.message);
          break;
        }
      }
    }
    await refresh();
    return n;
  }, [supabase, refresh]);

  const updateTransaction = React.useCallback<Store["updateTransaction"]>(async (id, patch) => {
    const { data, error } = await supabase.from("transactions").update(patch).eq("id", id).select().single();
    if (error) {
      toast.error(error.message);
      return false;
    }
    setTransactions((xs) => xs.map((x) => (x.id === id ? normTx(data as Transaction) : x)).sort(sortTx));
    return true;
  }, [supabase]);

  const deleteTransaction = React.useCallback<Store["deleteTransaction"]>(async (id) => {
    const prev = txRef.current.find((x) => x.id === id);
    setTransactions((xs) => xs.filter((x) => x.id !== id));
    const { error } = await supabase.from("transactions").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      if (prev) setTransactions((xs) => [prev, ...xs].sort(sortTx));
      return;
    }
    if (prev) {
      toast("Transaction deleted", {
        action: {
          label: "Undo",
          onClick: async () => {
            const { id: _id, created_at: _c, ...rest } = prev;
            void _id; void _c;
            const { data } = await supabase.from("transactions").insert(rest).select().single();
            if (data) setTransactions((xs) => [normTx(data as Transaction), ...xs].sort(sortTx));
          },
        },
      });
    }
  }, [supabase]);

  const saveAccount = React.useCallback<Store["saveAccount"]>(async (a) => {
    const q = a.id ? supabase.from("accounts").update(a).eq("id", a.id) : supabase.from("accounts").insert(a);
    const { data, error } = await q.select().single();
    if (error) {
      toast.error(error.message);
      return null;
    }
    const row = normAcc(data as Account);
    setAccounts((xs) => (a.id ? xs.map((x) => (x.id === a.id ? row : x)) : [...xs, row]));
    return row;
  }, [supabase]);

  const deleteAccount = React.useCallback<Store["deleteAccount"]>(async (id) => {
    const { error } = await supabase.from("accounts").delete().eq("id", id);
    if (error) {
      if (error.code === "23503") {
        await supabase.from("accounts").update({ archived: true }).eq("id", id);
        setAccounts((xs) => xs.map((x) => (x.id === id ? { ...x, archived: true } : x)));
        toast("Account has transactions, so it was archived instead.");
      } else toast.error(error.message);
      return;
    }
    setAccounts((xs) => xs.filter((x) => x.id !== id));
  }, [supabase]);

  const saveCategory = React.useCallback<Store["saveCategory"]>(async (c) => {
    const q = c.id ? supabase.from("categories").update(c).eq("id", c.id) : supabase.from("categories").insert(c);
    const { data, error } = await q.select().single();
    if (error) {
      toast.error(error.code === "23505" ? "A category with that name already exists." : error.message);
      return null;
    }
    const row = normCat(data as Category);
    setCategories((xs) => (c.id ? xs.map((x) => (x.id === c.id ? row : x)) : [...xs, row]));
    return row;
  }, [supabase]);

  const deleteCategory = React.useCallback<Store["deleteCategory"]>(async (id) => {
    const { error } = await supabase.from("categories").delete().eq("id", id);
    if (error) return void toast.error(error.message);
    setCategories((xs) => xs.filter((x) => x.id !== id));
    setTransactions((xs) => xs.map((t) => (t.category_id === id ? { ...t, category_id: null } : t)));
  }, [supabase]);

  const updateProfile = React.useCallback<Store["updateProfile"]>(async (patch) => {
    if (!userId) return;
    const { data, error } = await supabase.from("profiles").update(patch).eq("id", userId).select().single();
    if (error) return void toast.error(error.message);
    setProfile(normProfile(data as Profile));
  }, [supabase, userId]);

  const saveGoal = React.useCallback<Store["saveGoal"]>(async (g) => {
    const q = g.id ? supabase.from("savings_goals").update(g).eq("id", g.id) : supabase.from("savings_goals").insert(g);
    const { data, error } = await q.select().single();
    if (error) return void toast.error(error.message);
    const row = normGoal(data as SavingsGoal);
    setGoals((xs) => (g.id ? xs.map((x) => (x.id === g.id ? row : x)) : [...xs, row]));
  }, [supabase]);

  const deleteGoal = React.useCallback<Store["deleteGoal"]>(async (id) => {
    const { error } = await supabase.from("savings_goals").delete().eq("id", id);
    if (error) return void toast.error(error.message);
    setGoals((xs) => xs.filter((x) => x.id !== id));
  }, [supabase]);

  // keep the on-device copy in step with edits made in this session
  React.useEffect(() => {
    if (!ready || !userId) return;
    const t = setTimeout(() => writeCache(userId, { profile, accounts, categories, goals, transactions }), 400);
    return () => clearTimeout(t);
  }, [ready, userId, profile, accounts, categories, goals, transactions]);

  const dismissPendingTap = React.useCallback<Store["dismissPendingTap"]>(async (id) => {
    setPendingTaps((xs) => xs.filter((x) => x.id !== id));
    await supabase.from("pending_taps").delete().eq("id", id);
  }, [supabase]);

  const resolvePendingTap = React.useCallback<Store["resolvePendingTap"]>(async (id, amount) => {
    const tap = pendingTaps.find((x) => x.id === id);
    if (!tap || !(amount > 0)) return false;
    const label = tap.card || tap.merchant;
    const acc =
      accounts.find((a) => a.id === tap.account_id) ??
      accounts.find((a) => !a.archived && label && (a.name.toLowerCase().includes(label.toLowerCase()) || label.toLowerCase().includes(a.name.toLowerCase()))) ??
      accounts.find((a) => !a.archived && /octopus/i.test(a.name)) ??
      accounts.find((a) => !a.archived);
    if (!acc) return false;
    const transit = /(octopus|八達通|mtr|bus|transit|metro|ferry|tram)/i.test(`${label} ${acc.name}`);
    const cat = transit ? categories.find((c) => c.type === "expense" && c.name === "Transport") : undefined;
    const date = new Intl.DateTimeFormat("en-CA", { timeZone: profile?.timezone ?? "Asia/Hong_Kong", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(tap.tapped_at));
    const row = await addTransaction({
      type: "expense", amount: Math.round(amount * 100) / 100, description: tap.merchant || (transit ? `${acc.name} · transit` : acc.name), date,
      category_id: cat?.id ?? null, account_id: acc.id, to_account_id: null, tags: ["auto"], notes: null,
    });
    if (!row) return false;
    await dismissPendingTap(id);
    return true;
  }, [pendingTaps, accounts, categories, profile, addTransaction, dismissPendingTap]);

  const openComposer = React.useCallback<Store["openComposer"]>((opts) => {
    setComposer({ open: true, editing: opts?.editing ?? null, prefill: opts?.prefill ?? null });
  }, []);
  const closeComposer = React.useCallback(() => setComposer((c) => ({ ...c, open: false })), []);

  const value: Store = {
    ready, userId, email, profile, accounts, categories, transactions, goals, refresh,
    addTransaction, addTransactions, updateTransaction, deleteTransaction, saveAccount, deleteAccount, saveCategory, deleteCategory,
    updateProfile, saveGoal, deleteGoal, pendingTaps, resolvePendingTap, dismissPendingTap, hideAmounts, toggleHideAmounts, composer, openComposer, closeComposer,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
