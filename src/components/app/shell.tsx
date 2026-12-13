"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, List, Target, Wallet, Settings, Plus, Upload, LogOut } from "lucide-react";
import { StoreProvider, clearCache, useStore } from "./store";
import { Composer } from "./composer";
import { Splash } from "./splash";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/app", label: "Home", Icon: Home },
  { href: "/app/transactions", label: "Activity", Icon: List },
  { href: "/app/budgets", label: "Budgets", Icon: Target },
  { href: "/app/accounts", label: "Accounts", Icon: Wallet },
  { href: "/app/settings", label: "Settings", Icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <StoreProvider>
      <ShellInner>{children}</ShellInner>
    </StoreProvider>
  );
}

function ShellInner({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { openComposer, ready, accounts, categories } = useStore();

  React.useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  // ?add=1 opens quick add; ?card=…&merchant=… (from a Wallet tap without an amount) prefills it
  const handledAdd = React.useRef(false);
  React.useEffect(() => {
    if (handledAdd.current || !ready) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("add") !== "1") return;
    handledAdd.current = true;
    const card = (url.searchParams.get("card") ?? "").toLowerCase();
    const merchant = url.searchParams.get("merchant") ?? "";
    const acc = card
      ? accounts.find((a) => !a.archived && (a.name.toLowerCase() === card || card.includes(a.name.toLowerCase()) || a.name.toLowerCase().includes(card) || a.aliases.some((al) => card.includes(al.toLowerCase()))))
      : undefined;
    const transit = /(octopus|八達通|mtr|bus|transit|metro|ferry|tram)/i.test(`${card} ${merchant}`);
    const cat = transit ? categories.find((c) => c.type === "expense" && c.name === "Transport") : undefined;
    openComposer(card || merchant ? { prefill: { type: "expense", account_id: acc?.id, category_id: cat?.id ?? null, description: merchant || (acc?.name ?? "") } } : undefined);
    ["add", "card", "merchant"].forEach((k) => url.searchParams.delete(k));
    history.replaceState(null, "", url.pathname + url.search);
  }, [ready, accounts, categories, openComposer]);

  // keyboard shortcut: "n" for new
  React.useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key === "n" && !e.metaKey && !e.ctrlKey && !["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)) {
        e.preventDefault();
        openComposer();
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [openComposer]);

  // highlight the tapped tab immediately, before the route finishes switching
  const [pendingNav, setPendingNav] = React.useState<{ href: string; from: string } | null>(null);
  const setPending = (href: string) => setPendingNav({ href, from: path });
  // once the path changes the pending highlight is no longer needed
  const current = pendingNav && pendingNav.from === path ? pendingNav.href : path;
  const [spin, setSpin] = React.useState(0);
  const [burst, setBurst] = React.useState<{ x: number; y: number; r: number; d: number; key: number } | null>(null);
  const isActive = (href: string) => (href === "/app" ? current === "/app" : current.startsWith(href));

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[232px_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r px-3 py-5 md:flex">
        <Link href="/app" className="px-2"><Logo /></Link>
        <nav className="mt-8 flex flex-col gap-0.5">
          {NAV.map(({ href, label, Icon }) => (
            <Link key={href} href={href} prefetch onClick={() => setPending(href)} className={cn("flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition", isActive(href) ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}>
              <Icon className="size-[18px]" /> {label}
            </Link>
          ))}
          <Link href="/app/import" className={cn("flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition", isActive("/app/import") ? "bg-muted font-medium" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}>
            <Upload className="size-[18px]" /> Import
          </Link>
        </nav>
        <div className="mt-auto flex items-center justify-between px-1">
          <form action="/auth/signout" method="post" onSubmit={() => clearCache()}>
            <button className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-muted-foreground hover:text-foreground"><LogOut className="size-4" /> Sign out</button>
          </form>
          <ThemeToggle />
        </div>
      </aside>

      <div className="min-w-0">
        {/* Mobile top bar */}
        <header className="pt-safe sticky top-0 z-30 glass border-b md:hidden">
          <div className="flex h-14 items-center justify-between px-4">
            <Link href="/app"><Logo /></Link>
            <div className="flex items-center">
              <Link href="/app/import" className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted" aria-label="Import"><Upload className="size-[18px]" /></Link>
              <ThemeToggle />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl px-4 pb-44 pt-5 md:px-8 md:pb-12 md:pt-8">
          {ready ? children : <Skeleton />}
        </main>
      </div>

      {/* Mobile tab bar */}
      {/* Floating pill tab bar (mobile) */}
      <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[calc(env(safe-area-inset-bottom)+10px)] md:hidden">
        <div className="tabbar-pill pointer-events-auto mx-auto flex h-16 max-w-[520px] items-center gap-1 rounded-[32px] p-1.5">
          {NAV.map(({ href, label, Icon }) => {
            const on = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                prefetch
                onClick={() => setPending(href)}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[26px] text-[10.5px] font-semibold transition-colors duration-200",
                  on ? "tabbar-on text-foreground" : "text-muted-foreground active:bg-muted/60",
                )}
              >
                <Icon className="size-[21px]" strokeWidth={on ? 2.3 : 1.8} />
                {label}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Glowing + disc: slowly turning gradient, quick spin on tap */}
      <button
        onClick={(e) => {
          setSpin((n) => n + 1);
          const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          if (reduce) return openComposer();
          // splash outward from the button, then bring up the sheet through it
          const b = e.currentTarget.getBoundingClientRect();
          const x = b.left + b.width / 2, y = b.top + b.height / 2;
          const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
          setBurst({ x, y, r, d: b.width, key: Date.now() });
          setTimeout(() => openComposer(), 170);
          setTimeout(() => setBurst(null), 760);
        }}
        aria-label="Add transaction"
        className="fab-glow fixed bottom-[calc(env(safe-area-inset-bottom)+88px)] right-5 z-40 size-14 rounded-full transition-transform active:scale-90 md:bottom-8 md:right-8 md:size-16"
      >
        <span key={spin} className={cn("fab-disc absolute inset-0 grid place-items-center overflow-hidden rounded-full text-[#0b0b12]", spin > 0 && "fab-burst")}>
          <span className="fab-disc-color absolute inset-[-25%]" aria-hidden />
          <span className="fab-disc-grooves absolute inset-0 rounded-full" aria-hidden />
          <span className="absolute inset-[34%] rounded-full bg-white/25 ring-1 ring-black/10" aria-hidden />
          <Plus className="relative size-7" strokeWidth={2.4} />
        </span>
      </button>

      {burst && (
        <div
          key={burst.key}
          aria-hidden
          className="fab-splash pointer-events-none fixed z-[45] rounded-full"
          style={{ left: burst.x - burst.r, top: burst.y - burst.r, width: burst.r * 2, height: burst.r * 2, ["--s0" as string]: burst.d / (burst.r * 2) }}
        />
      )}
      <Composer />
      <Splash ready={ready} />
    </div>
  );
}

function Skeleton() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="h-8 w-40 rounded-lg bg-muted" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-28 rounded-2xl bg-muted" />)}</div>
      <div className="h-64 rounded-2xl bg-muted" />
    </div>
  );
}
