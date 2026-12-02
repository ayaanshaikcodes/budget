"use client";
import * as React from "react";
import { toast } from "sonner";
import { Bell, BellOff, Copy, Download, Gift, Globe, KeyRound, LogOut, Plus, Smartphone, Trash2, Zap, Tags, User, Palette, ShieldCheck } from "lucide-react";
import { InviteFriends } from "@/components/app/invite";
import { createClient } from "@/lib/supabase/client";
import { clearCache, useStore } from "@/components/app/store";
import { PageHeader } from "@/components/app/bits";
import { CatIcon, ICONS } from "@/components/app/cat-icon";
import { ThemePicker } from "@/components/theme";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { CURRENCIES, REGIONS, regionByCode, timeZones } from "@/lib/regions";
import { Segmented, Switch } from "@/components/ui/misc";
import { Sheet } from "@/components/ui/sheet";
import { download, toCSV } from "@/lib/export";
import type { Category } from "@/lib/types";
import { cn, currencySymbol, getMoneyConfig, randomToken, sha256Hex, today } from "@/lib/utils";

function Section({ icon, title, desc, children }: { icon: React.ReactNode; title: string; desc?: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted">{icon}</span>
          <div><h2 className="font-semibold tracking-tight">{title}</h2>{desc && <p className="text-sm text-muted-foreground">{desc}</p>}</div>
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

export default function SettingsPage() {
  const { profile, email, updateProfile, transactions, accounts, categories, goals } = useStore();
  const [name, setName] = React.useState(profile?.display_name ?? "");
  const [pw, setPw] = React.useState("");
  const supabase = createClient();
  const resetMode = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("reset") === "1";

  return (
    <div className="space-y-4">
      <PageHeader title="Settings" />

      <Section icon={<User className="size-4" />} title="Profile" desc={email ?? undefined}>
        <div className="flex gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
          <Button variant="outline" onClick={() => updateProfile({ display_name: name.trim() || null }).then(() => toast.success("Saved"))}>Save</Button>
        </div>
        <div className={cn("space-y-1.5 rounded-xl", resetMode && "ring-2 ring-accent-2 p-3")}>
          <Label>{resetMode ? "Set a new password" : "Change password"}</Label>
          <div className="flex gap-2">
            <Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password (8+ characters)" autoComplete="new-password" />
            <Button variant="outline" disabled={pw.length < 8} onClick={async () => {
              const { error } = await supabase.auth.updateUser({ password: pw });
              if (error) toast.error(error.message); else { toast.success("Password updated"); setPw(""); }
            }}>Update</Button>
          </div>
        </div>
      </Section>

      <RegionSettings />

      <Section icon={<Gift className="size-4" />} title="Invite friends" desc="Share a link to sign up for Budget."><InviteFriends /></Section>

      <Section icon={<Palette className="size-4" />} title="Appearance"><ThemePicker /></Section>

      <AutoTracking />
      <Notifications />
      <Categories categories={categories} />

      <Section icon={<Download className="size-4" />} title="Export your data" desc="Everything you've logged, yours to keep.">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => download(`budget-transactions-${today()}.csv`, toCSV(transactions, accounts, categories))}><Download /> Transactions (CSV)</Button>
          <Button variant="outline" onClick={() => download(`budget-backup-${today()}.json`, JSON.stringify({ exported_at: new Date().toISOString(), profile, accounts, categories, goals, transactions }, null, 2), "application/json")}><Download /> Full backup (JSON)</Button>
        </div>
      </Section>

      <Section icon={<ShieldCheck className="size-4" />} title="Privacy & security">
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Every table is protected by row-level security — only your account can read or change your records.</li>
          <li>Budget never asks for or stores bank passwords. Imports are files you choose; auto-tracking uses a token you can revoke.</li>
        </ul>
        <form action="/auth/signout" method="post" onSubmit={() => clearCache()}><Button variant="outline" className="w-full"><LogOut /> Sign out</Button></form>
      </Section>
    </div>
  );
}

/* ---------------- Region & currency ---------------- */

function RegionSettings() {
  const { profile, updateProfile, transactions } = useStore();
  const zones = React.useMemo(() => timeZones(), []);
  if (!profile) return null;
  const region = regionByCode(profile.region);
  const currencyName = (c: string) => {
    try { return new Intl.DisplayNames(["en"], { type: "currency" }).of(c) ?? c; } catch { return c; }
  };
  async function changeCurrency(c: string) {
    if (c === profile!.currency) return;
    if (transactions.length && !confirm(`Show all amounts in ${c}? Existing amounts keep their numbers — Budget doesn't convert between currencies.`)) return;
    await updateProfile({ currency: c });
    toast.success(`Amounts now shown in ${c}`);
  }
  return (
    <Section icon={<Globe className="size-4" />} title="Region & currency" desc="Your main region sets your currency, time zone and number format. Change any of them separately.">
      <div className="space-y-1">
        <Label>Main region</Label>
        <Select
          value={profile.region}
          onChange={async (e) => {
            const r = regionByCode(e.target.value);
            if (!r) return;
            if (transactions.length && r.currency !== profile.currency && !confirm(`Switch to ${r.name}? Amounts will show in ${r.currency} — existing numbers aren't converted.`)) return;
            await updateProfile({ region: r.code, currency: r.currency, timezone: r.timezone });
            toast.success(`Region set to ${r.name}`);
          }}
        >
          {REGIONS.map((r) => <option key={r.code} value={r.code}>{r.flag} {r.name}</option>)}
          {!region && <option value={profile.region}>{profile.region}</option>}
        </Select>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="space-y-1">
          <Label>Currency</Label>
          <Select value={profile.currency} onChange={(e) => changeCurrency(e.target.value)}>
            {[...new Set([profile.currency, ...CURRENCIES])].map((c) => <option key={c} value={c}>{c} · {currencyName(c)}</option>)}
          </Select>
        </div>
        <div className="space-y-1">
          <Label>Time zone</Label>
          <Select value={profile.timezone} onChange={(e) => updateProfile({ timezone: e.target.value })}>
            {[...new Set([profile.timezone, ...zones])].map((z) => <option key={z} value={z}>{z.replace(/_/g, " ")}</option>)}
          </Select>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Preview: {currencySymbol()} amounts look like <span className="font-medium text-foreground tabular">{new Intl.NumberFormat(region?.locale ?? "en", { style: "currency", currency: profile.currency }).format(1234.5)}</span></p>
    </Section>
  );
}

/* ---------------- Auto-tracking (iPhone Shortcuts) ---------------- */

function AutoTracking() {
  const supabase = createClient();
  const [tokens, setTokens] = React.useState<{ id: string; name: string; last_used_at: string | null; created_at: string }[]>([]);
  const [fresh, setFresh] = React.useState<string | null>(null);
  const [origin, setOrigin] = React.useState("");
  const load = React.useCallback(async () => {
    const { data } = await supabase.from("api_tokens").select("id,name,last_used_at,created_at").order("created_at", { ascending: false });
    setTokens(data ?? []);
  }, [supabase]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only values after mount
  React.useEffect(() => { setOrigin(window.location.origin); load(); }, [load]);

  async function create() {
    const token = "bgt_" + randomToken(24);
    const { error } = await supabase.from("api_tokens").insert({ name: "iPhone Shortcut", token_hash: await sha256Hex(token) });
    if (error) return void toast.error(error.message);
    setFresh(token);
    load();
  }
  const copy = (s: string) => navigator.clipboard.writeText(s).then(() => toast.success("Copied"));
  const url = `${origin}/api/shortcut`;

  const header = fresh ? `Bearer ${fresh}` : "";

  return (
    <Section icon={<Zap className="size-4" />} title="Auto-tracking with Apple Wallet" desc="Log every Apple Pay or transit card tap automatically with an iPhone Shortcuts automation. Takes about 2 minutes, once.">
      <ol className="space-y-3">
        <Step n={1} title="Create your key">
          {fresh ? (
            <div className="space-y-2 rounded-xl border border-accent-2/40 bg-accent-2/5 p-3">
              <p className="text-sm font-medium">Your key is ready. Keep this page open while you set up the Shortcut — it won&apos;t be shown again.</p>
              <CopyField value={fresh} onCopy={copy} label="Key" />
            </div>
          ) : (
            <Button variant="brand" onClick={create}><KeyRound /> Create a Shortcut key</Button>
          )}
        </Step>

        <Step n={2} title="Start the automation">
          <p>Open <b>Shortcuts</b> → <b>Automation</b> → <b>+</b> → <b>Wallet</b> <span className="text-muted-foreground">(called “Transaction” on iOS 17–18)</span>. Pick your cards (e.g. HSBC Mastercard, Octopus), choose <b>Run Immediately</b>, then <b>Next</b> → <b>New Blank Automation</b>.</p>
        </Step>

        <Step n={3} title="Add “Get Contents of URL”">
          <p>Search for the action <b>Get Contents of URL</b> and paste this as the URL:</p>
          <CopyField value={url} onCopy={copy} label="URL" />
          <p>Tap the <b>›</b> arrow to show more options and set <b>Method</b> to <b>POST</b>.</p>
        </Step>

        <Step n={4} title="Add the header">
          <p>Under <b>Headers</b>, tap <b>Add new header</b> and fill in exactly:</p>
          <FieldTable
            rows={[
              { k: "Key", v: "Authorization", copy: "Authorization" },
              { k: "Text", v: header || "Bearer  + your key (create it in step 1)", copy: header || null, mono: !!header },
            ]}
            onCopy={copy}
          />
          <p className="text-xs text-muted-foreground">The Text is the word <b>Bearer</b>, one space, then your key starting with <code>bgt_</code>.</p>
        </Step>

        <Step n={5} title="Add the request body">
          <p>Set <b>Request Body</b> to <b>JSON</b>, then <b>Add new field</b> → <b>Text</b> three times:</p>
          <div className="overflow-hidden rounded-xl border text-sm">
            <div className="grid grid-cols-[1fr_1.4fr] bg-muted/60 px-3 py-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground"><span>Key · copy &amp; paste</span><span>Text · pick, don&apos;t type</span></div>
            {[
              ["amount", "Shortcut Input › Amount"],
              ["merchant", "Shortcut Input › Merchant"],
              ["card", "Shortcut Input › Card"],
            ].map(([k, v]) => (
              <div key={k} className="grid grid-cols-[1fr_1.4fr] items-center border-t px-3 py-2">
                <span className="flex items-center gap-1.5 font-mono">{k}<button type="button" onClick={() => copy(k)} className="text-muted-foreground hover:text-foreground" aria-label={`Copy ${k}`}><Copy className="size-3.5" /></button></span>
                <span className="text-muted-foreground"><span className="rounded-md bg-accent-2/15 px-1.5 py-0.5 text-accent-2">{v}</span></span>
              </div>
            ))}
          </div>
          <div className="rounded-xl bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">
            <p className="font-medium text-foreground">Why no copy button for the Text?</p>
            <p className="mt-0.5">These are live values Shortcuts fills in when you pay — pasted words wouldn&apos;t work. For each row:</p>
            <ol className="mt-1.5 list-decimal space-y-0.5 pl-4">
              <li>Tap the empty <b>Text</b> box.</li>
              <li>Above the keyboard, tap <b>Shortcut Input</b>.</li>
              <li>Tap the blue <b>Shortcut Input</b> bubble that appears and choose <b>Amount</b> (or <b>Merchant</b> / <b>Card</b>).</li>
            </ol>
          </div>
        </Step>

        <Step n={6} title="Octopus or other transit cards (separate automation)">
          <p>Apple doesn&apos;t share the fare — or even the card name — for transit taps, so give Octopus its own automation:</p>
          <ol className="list-decimal space-y-1 pl-4">
            <li>In the automation above, <b>untick Octopus</b> so it only has your bank cards.</li>
            <li>New automation → <b>Wallet</b> → tick only <b>Octopus</b> → <b>Run Immediately</b>.</li>
            <li>Add <b>Get Contents of URL</b> with the same URL, Method POST and header as steps 3–4.</li>
            <li>Request Body <b>JSON</b>: <code>amount</code> = Shortcut Input › Amount, and <code>card</code> = type the word <b>Octopus</b> (plain text, not a variable).</li>
          </ol>
          <p className="text-xs text-muted-foreground">Wallet doesn&apos;t know the fare until you tap out, so each Octopus tap is saved under <b>Fares to add</b> on your dashboard (and you get a notification if they&apos;re on). After your trip, check the fare in Wallet and enter it — it&apos;s logged as Octopus → Transport.</p>
        </Step>

        <Step n={7} title="Done — test it">
          <p>Tap <b>Done</b>. Next time you pay or tap your card, it appears in Activity tagged ⚡. Card names are matched to your accounts — if one doesn&apos;t match, add the name as an alias in Accounts.</p>
        </Step>
      </ol>

      {tokens.length > 0 && (
        <div className="space-y-2">
          <Label>Your keys</Label>
          <div className="divide-y rounded-xl border">
            {tokens.map((t) => (
              <div key={t.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                <Smartphone className="size-4 text-muted-foreground" />
                <div className="flex-1"><p>{t.name}</p><p className="text-xs text-muted-foreground">{t.last_used_at ? `Last used ${new Date(t.last_used_at).toLocaleString("en-GB", { timeZone: getMoneyConfig().timezone })}` : "Not used yet"}</p></div>
                <Button variant="ghost" size="sm" onClick={async () => { await supabase.from("api_tokens").delete().eq("id", t.id); load(); toast("Key revoked"); }}>Revoke</Button>
              </div>
            ))}
          </div>
          {!fresh && <Button variant="outline" size="sm" onClick={create}><KeyRound /> Create another key</Button>}
        </div>
      )}
      <p className="text-xs text-muted-foreground">Apple only runs this for taps made with iPhone or Apple Watch and it occasionally times out — so the 9 PM check-in still helps catch anything missed.</p>
    </Section>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="brand-gradient grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold text-[#0b0b12]">{n}</span>
      <div className="min-w-0 flex-1 space-y-2 pt-0.5 text-sm">
        <p className="font-semibold">{title}</p>
        {children}
      </div>
    </li>
  );
}

function CopyField({ value, onCopy, label }: { value: string; onCopy: (s: string) => void; label: string }) {
  return (
    <div className="flex gap-2">
      <Input readOnly value={value} className="h-10 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} aria-label={label} />
      <Button variant="outline" size="icon" onClick={() => onCopy(value)} aria-label={`Copy ${label}`}><Copy /></Button>
    </div>
  );
}

function FieldTable({ rows, onCopy }: { rows: { k: string; v: string; copy: string | null; mono?: boolean }[]; onCopy: (s: string) => void }) {
  return (
    <div className="overflow-hidden rounded-xl border text-sm">
      {rows.map((r, i) => (
        <div key={r.k} className={cn("grid grid-cols-[44px_1fr_auto] items-center gap-2 px-3 py-2", i > 0 && "border-t")}>
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{r.k}</span>
          <span className={cn("min-w-0", r.copy ? "font-mono text-[13px]" : "text-muted-foreground", r.mono && "break-all text-xs")}>{r.v}</span>
          {r.copy ? (
            <Button variant="outline" size="icon" className="size-9" onClick={() => onCopy(r.copy!)} aria-label={`Copy ${r.k}`}><Copy /></Button>
          ) : <span />}
        </div>
      ))}
    </div>
  );
}

/* ---------------- Notifications ---------------- */

function urlB64ToUint8Array(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

function Notifications() {
  const { profile, updateProfile } = useStore();
  const supabase = createClient();
  const [state, setState] = React.useState<"unsupported" | "needs-install" | "default" | "granted" | "denied" | "loading">("loading");
  const [subscribed, setSubscribed] = React.useState(false);

  React.useEffect(() => {
    (async () => {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        setState(ios && !standalone ? "needs-install" : "unsupported");
        return;
      }
      setState(Notification.permission as "default" | "granted" | "denied");
      const reg = await navigator.serviceWorker.ready;
      setSubscribed(!!(await reg.pushManager.getSubscription()));
    })();
  }, []);

  async function enable() {
    try {
      const perm = await Notification.requestPermission();
      setState(perm as "default" | "granted" | "denied");
      if (perm !== "granted") return void toast.error("Notifications were not allowed");
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!) }));
      const j = sub.toJSON();
      await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
      const { error } = await supabase.from("push_subscriptions").insert({ endpoint: sub.endpoint, p256dh: j.keys!.p256dh, auth: j.keys!.auth });
      if (error) throw error;
      setSubscribed(true);
      toast.success("Notifications on for this device");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't enable notifications");
    }
  }
  async function disable() {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
      await sub.unsubscribe();
    }
    setSubscribed(false);
  }
  async function test() {
    const r = await fetch("/api/push/notify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: "Budget", body: "Notifications are working 🎉", tag: "test" }) });
    if (!r.ok) toast.error("Test failed"); else toast.success("Sent — check your notifications");
  }

  const toggles: { k: "notify_daily" | "notify_weekly" | "notify_monthly" | "notify_budget"; t: string; d: string }[] = [
    { k: "notify_daily", t: "Nightly check-in · 9 PM", d: "“Logged everything today?” with today's total" },
    { k: "notify_weekly", t: "Weekly summary · Sunday", d: "What you spent this week vs last week" },
    { k: "notify_monthly", t: "Monthly report · 1st", d: "Last month's spending, income and savings" },
    { k: "notify_budget", t: "Budget limit warnings", d: "When a category hits 80% and 100%" },
  ];

  return (
    <Section icon={<Bell className="size-4" />} title="Notifications" desc="Reminders that keep the habit going.">
      {state === "needs-install" ? (
        <div className="rounded-xl bg-muted p-3 text-sm">
          <p className="font-medium">Add Budget to your Home Screen first</p>
          <p className="mt-1 text-muted-foreground">On iPhone, web notifications only work for installed apps (iOS 16.4+). In Safari tap <b>Share</b> → <b>Add to Home Screen</b>, open Budget from there, then come back here.</p>
        </div>
      ) : state === "unsupported" ? (
        <p className="text-sm text-muted-foreground">This browser doesn&apos;t support push notifications.</p>
      ) : state === "denied" ? (
        <p className="text-sm text-muted-foreground">Notifications are blocked. Re-enable them in Settings → Notifications → Budget.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {subscribed ? (
            <>
              <Button variant="outline" onClick={test}><Bell /> Send test</Button>
              <Button variant="ghost" onClick={disable}><BellOff /> Turn off on this device</Button>
            </>
          ) : (
            <Button variant="brand" onClick={enable} disabled={state === "loading"}><Bell /> Enable on this device</Button>
          )}
        </div>
      )}
      <div className="divide-y rounded-xl border">
        {toggles.map(({ k, t, d }) => (
          <div key={k} className="flex items-center gap-3 px-3 py-3">
            <div className="flex-1"><p className="text-sm font-medium">{t}</p><p className="text-xs text-muted-foreground">{d}</p></div>
            <Switch checked={!!profile?.[k]} onChange={(v) => updateProfile({ [k]: v })} label={t} />
          </div>
        ))}
      </div>
    </Section>
  );
}

/* ---------------- Categories ---------------- */

const PALETTE = ["#f97316", "#3b82f6", "#ec4899", "#22c55e", "#a855f7", "#06b6d4", "#6366f1", "#14b8a6", "#ef4444", "#eab308", "#f472b6", "#94a3b8"];

function Categories({ categories }: { categories: Category[] }) {
  const { saveCategory, deleteCategory } = useStore();
  const [type, setType] = React.useState<"expense" | "income">("expense");
  const [edit, setEdit] = React.useState<Category | "new" | null>(null);
  const [f, setF] = React.useState({ name: "", icon: "circle", color: PALETTE[0], limit: "", essential: false });
  const open = (c: Category | "new") => {
    const x = c === "new" ? null : c;
    setF({ name: x?.name ?? "", icon: x?.icon ?? "circle", color: x?.color ?? PALETTE[categories.length % PALETTE.length], limit: x?.monthly_limit ? String(x.monthly_limit) : "", essential: x?.essential ?? false });
    setEdit(c);
  };
  const cur = edit && edit !== "new" ? edit : null;
  return (
    <Section icon={<Tags className="size-4" />} title="Categories">
      <div className="flex items-center justify-between gap-2">
        <Segmented value={type} onChange={setType} options={[{ value: "expense", label: "Expense" }, { value: "income", label: "Income" }]} />
        <Button size="sm" variant="outline" onClick={() => open("new")}><Plus /> Add</Button>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {categories.filter((c) => c.type === type).map((c) => (
          <button key={c.id} onClick={() => open(c)} className={cn("flex items-center gap-2 rounded-xl border p-2 text-left text-sm hover:bg-muted", c.archived && "opacity-50")}>
            <CatIcon icon={c.icon} color={c.color} size="sm" />
            <span className="truncate">{c.name}</span>
          </button>
        ))}
      </div>
      <Sheet open={!!edit} onOpenChange={(o) => !o && setEdit(null)} title={cur ? "Edit category" : "New category"}>
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          const row = await saveCategory({ ...(cur ? { id: cur.id } : {}), name: f.name.trim(), type: cur?.type ?? type, icon: f.icon, color: f.color, monthly_limit: f.limit ? Number(f.limit) : null, essential: f.essential });
          if (row) setEdit(null);
        }}>
          <div className="space-y-1"><Label>Name</Label><Input required maxLength={40} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div className="space-y-1">
            <Label>Icon</Label>
            <div className="grid grid-cols-7 gap-1.5">
              {Object.keys(ICONS).filter((k) => k !== "transfer").map((k) => (
                <button key={k} type="button" onClick={() => setF({ ...f, icon: k })} className={cn("rounded-xl p-1", f.icon === k && "ring-2 ring-accent-2")}><CatIcon icon={k} color={f.color} size="sm" className="mx-auto" /></button>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <Label>Colour</Label>
            <div className="flex flex-wrap gap-2">{PALETTE.map((c) => <button key={c} type="button" onClick={() => setF({ ...f, color: c })} className={cn("size-7 rounded-full ring-offset-2 ring-offset-background", f.color === c && "ring-2 ring-foreground")} style={{ background: c }} aria-label={c} />)}</div>
          </div>
          {(cur?.type ?? type) === "expense" && (
            <>
              <div className="space-y-1"><Label>Monthly limit ({currencySymbol()})</Label><Input inputMode="decimal" value={f.limit} onChange={(e) => setF({ ...f, limit: e.target.value })} placeholder="No limit" /></div>
              <label className="flex items-center gap-3 text-sm"><Switch checked={f.essential} onChange={(v) => setF({ ...f, essential: v })} /> Essential (rent, transport, tuition…)</label>
            </>
          )}
          <div className="flex gap-2">
            {cur && <Button type="button" variant="outline" onClick={async () => { await saveCategory({ id: cur.id, name: cur.name, type: cur.type, archived: !cur.archived }); setEdit(null); }}>{cur.archived ? "Unarchive" : "Archive"}</Button>}
            {cur && <Button type="button" variant="outline" size="icon" className="size-10" aria-label="Delete category" onClick={async () => { if (confirm(`Delete ${cur.name}? Its transactions become uncategorised.`)) { await deleteCategory(cur.id); setEdit(null); } }}><Trash2 className="text-danger" /></Button>}
            <Button type="submit" variant="brand" className="flex-1">Save</Button>
          </div>
        </form>
      </Sheet>
    </Section>
  );
}
