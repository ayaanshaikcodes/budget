import Link from "next/link";
import {
  ArrowRight, BellRing, Zap, PieChart, ShieldCheck, FileSpreadsheet, Wallet, Smartphone, Sparkles, TrainFront, Utensils, ShoppingBasket, Repeat,
} from "lucide-react";
import { Logo, LogoMark } from "@/components/logo";
import { ThemeToggle } from "@/components/theme";
import { Button } from "@/components/ui/button";

export default function Landing() {
  return (
    <div className="relative min-h-dvh overflow-x-hidden">
      <div className="grid-bg pointer-events-none absolute inset-x-0 top-0 h-[720px]" />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(129,140,248,.22),transparent)] blur-2xl" />

      <header className="pt-safe sticky top-0 z-40 border-b border-transparent glass">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/"><Logo /></Link>
          <nav className="flex items-center gap-1.5">
            <a href="#features" className="hidden rounded-full px-3 py-2 text-sm text-muted-foreground hover:text-foreground sm:block">Features</a>
            <a href="#auto" className="hidden rounded-full px-3 py-2 text-sm text-muted-foreground hover:text-foreground sm:block">Auto-tracking</a>
            <ThemeToggle />
            <Button asChild variant="ghost" size="sm"><Link href="/login">Log in</Link></Button>
            <Button asChild size="sm"><Link href="/login?mode=signup">Get started</Link></Button>
          </nav>
        </div>
      </header>

      <main>
        {/* HERO */}
        <section className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-14 md:grid-cols-[1.1fr_.9fr] md:pt-24">
          <div className="rise">
            <span className="inline-flex items-center gap-2 rounded-full border bg-card/70 px-3 py-1 text-xs text-muted-foreground">
              <span className="size-1.5 rounded-full bg-accent shadow-[0_0_10px_var(--accent)]" /> Any currency · Any bank · Set your home region
            </span>
            <h1 className="mt-6 text-[44px] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-6xl md:text-7xl">
              Know where your money goes.
              <br />
              <span className="brand-text">Decide where it should go.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg text-muted-foreground">
              Budget is a calm, fast expense tracker. Log a purchase in two taps — or let your iPhone log Apple Pay and transit card taps for you — then see exactly where your money leaks.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild variant="brand" size="lg"><Link href="/login?mode=signup">Start tracking — free <ArrowRight /></Link></Button>
              <Button asChild variant="outline" size="lg"><Link href="/login">I have an account</Link></Button>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">Install it to your Home Screen. No bank passwords, ever.</p>
          </div>
          <PhonePreview />
        </section>

        {/* HK STRIP */}
        <section className="border-y bg-card/40">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-3 px-5 py-6 text-sm text-muted-foreground">
            {["35+ currencies", "Bank accounts", "Debit & credit cards", "Transit cards", "E-wallets", "Cash", "Apple Pay", "CSV statements"].map((x) => (
              <span key={x} className="font-medium tracking-tight">{x}</span>
            ))}
          </div>
        </section>

        {/* FEATURES */}
        <section id="features" className="mx-auto max-w-6xl px-5 py-24">
          <h2 className="max-w-xl text-3xl font-semibold tracking-tight sm:text-4xl">Everything you need to stop the leaks. Nothing you don&apos;t.</h2>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { I: Zap, t: "Two-tap logging", d: "A glowing + is always one thumb away. Remembers your usual categories and accounts, suggests the rest, and duplicates repeats." },
              { I: PieChart, t: "A dashboard that tells the truth", d: "Income, expenses, remaining budget and savings rate at a glance — with spending vs. category limits." },
              { I: BellRing, t: "Limits that speak up", d: "Gentle heads-up at 80%, a firm alert at 100%. Plus a nightly 9 PM nudge to log anything you missed." },
              { I: Sparkles, t: "Insights, not noise", d: "Spots categories running hot, repeat small buys and forgotten subscriptions — and what cutting back would save." },
              { I: Wallet, t: "Every account, no double counting", d: "Bank accounts, cards, transit cards, e-wallets and cash. Transfers and card repayments never inflate your spending." },
              { I: FileSpreadsheet, t: "Statement import", d: "Drop in an HSBC or any bank CSV. Columns detected, categories suggested, duplicates skipped — you review before import." },
            ].map(({ I, t, d }) => (
              <div key={t} className="group rounded-2xl border bg-card p-6 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-black/5">
                <div className="grid size-10 place-items-center rounded-xl bg-muted text-foreground transition group-hover:brand-gradient group-hover:text-black"><I className="size-5" /></div>
                <h3 className="mt-4 font-semibold tracking-tight">{t}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* AUTO */}
        <section id="auto" className="mx-auto max-w-6xl px-5 pb-24">
          <div className="relative overflow-hidden rounded-3xl border bg-card p-8 sm:p-12">
            <div className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-[radial-gradient(closest-side,rgba(94,234,212,.25),transparent)]" />
            <div className="grid gap-10 md:grid-cols-2">
              <div>
                <span className="text-sm font-medium text-accent-2">Auto-tracking</span>
                <h2 className="mt-2 text-3xl font-semibold tracking-tight">Tap to pay. It&apos;s already logged.</h2>
                <p className="mt-4 text-muted-foreground">
                  An iPhone Shortcuts automation runs every time you tap a card or transit pass in Apple Wallet, and sends the amount and merchant straight into Budget — matched to the right account and category.
                </p>
              </div>
              <ol className="space-y-4">
                {[
                  { I: ShieldCheck, t: "Create a private key in Settings", d: "A one-time token only Budget can verify. No bank login involved." },
                  { I: Smartphone, t: "Add one Shortcuts automation", d: "Wallet → choose your cards → Get contents of URL. Two minutes, once." },
                  { I: Zap, t: "Pay as usual", d: "Each tap lands in Budget, tagged auto. Fix the category later if needed." },
                ].map(({ I, t, d }, i) => (
                  <li key={t} className="flex gap-4 rounded-2xl border bg-background/60 p-4">
                    <div className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold">{i + 1}</div>
                    <div>
                      <p className="flex items-center gap-2 font-medium"><I className="size-4 text-muted-foreground" />{t}</p>
                      <p className="text-sm text-muted-foreground">{d}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-6xl px-5 pb-28 text-center">
          <LogoMark className="mx-auto size-16 rounded-[18px] shadow-[0_10px_40px_-8px_rgba(129,140,248,.6)]" />
          <h2 className="mx-auto mt-8 max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">Spend on purpose.</h2>
          <p className="mx-auto mt-4 max-w-md text-muted-foreground">Set it up in a minute. Add to Home Screen and it feels like a native app.</p>
          <Button asChild variant="brand" size="lg" className="mt-8"><Link href="/login?mode=signup">Create your Budget <ArrowRight /></Link></Button>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 py-8 text-sm text-muted-foreground sm:flex-row">
          <Logo className="scale-90" />
          <p>Your data is private to your account, protected by row-level security.</p>
        </div>
      </footer>
    </div>
  );
}

function PhonePreview() {
  const cats = [
    { I: Utensils, n: "Food & Dining", c: "#f97316", s: 2140, l: 2500 },
    { I: TrainFront, n: "Transport", c: "#3b82f6", s: 610, l: 800 },
    { I: ShoppingBasket, n: "Groceries", c: "#22c55e", s: 980, l: 1500 },
    { I: Repeat, n: "Subscriptions", c: "#06b6d4", s: 268, l: 250 },
  ];
  return (
    <div className="relative mx-auto w-full max-w-[340px] rise [animation-delay:.12s]">
      <div className="absolute -inset-8 rounded-[3rem] bg-[radial-gradient(closest-side,rgba(129,140,248,.25),transparent)] blur-xl" />
      <div className="relative rounded-[2.8rem] border-[10px] border-[#0c0c12] bg-[#08080c] p-4 text-[#f4f4f6] shadow-2xl ring-1 ring-white/10">
        <div className="mx-auto mb-4 h-6 w-24 rounded-full bg-black" />
        <p className="text-xs text-white/50">December</p>
        <p className="text-[28px] font-semibold tracking-tight tabular">$4,212<span className="text-white/40">.50</span></p>
        <p className="text-xs text-white/50">spent · <span className="text-[#5eead4]">$3,787 left</span></p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {[["Income", "$9,500"], ["Savings rate", "38%"]].map(([a, b]) => (
            <div key={a} className="rounded-2xl bg-white/[0.06] p-3">
              <p className="text-[10px] uppercase tracking-wide text-white/45">{a}</p>
              <p className="mt-0.5 font-semibold tabular">{b}</p>
            </div>
          ))}
        </div>
        <div className="mt-3 space-y-2.5 rounded-2xl bg-white/[0.06] p-3">
          {cats.map(({ I, n, c, s, l }) => {
            const pct = Math.min(100, (s / l) * 100);
            const col = s >= l ? "#f87171" : s >= l * 0.8 ? "#fbbf24" : undefined;
            return (
              <div key={n}>
                <div className="flex items-center gap-2 text-xs">
                  <span className="grid size-6 place-items-center rounded-lg" style={{ background: c + "26", color: c }}><I className="size-3" /></span>
                  <span className="flex-1">{n}</span>
                  <span className="tabular text-white/60">{Math.round(pct)}%</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className={col ? "h-full rounded-full" : "brand-gradient h-full rounded-full"} style={{ width: pct + "%", background: col }} />
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-3 rounded-2xl bg-white/[0.06] p-3 text-xs">
          <div className="flex items-center gap-2"><span className="grid size-6 place-items-center rounded-lg bg-[#f5a623]/20 text-[#f5a623]"><TrainFront className="size-3" /></span><span className="flex-1">Metro · Transit card</span><span className="tabular">−$12.90</span></div>
        </div>
        <div className="mt-6 flex justify-end">
          <div className="brand-gradient fab-glow relative grid size-12 place-items-center rounded-full text-2xl font-light text-black">+</div>
        </div>
      </div>
    </div>
  );
}
