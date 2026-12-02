"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, List, Target, Wallet, Settings, Plus, Upload, LogOut } from "lucide-react";
import { StoreProvider, useStore } from "./store";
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
  const { openComposer, ready } = useStore();

  React.useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    const url = new URL(window.location.href);
    if (url.searchParams.get("add") === "1") {
      openComposer();
      url.searchParams.delete("add");
      history.replaceState(null, "", url.pathname + url.search);
    }
  }, [openComposer]);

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

  const isActive = (href: string) => (href === "/app" ? path === "/app" : path.startsWith(href));

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[232px_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r px-3 py-5 md:flex">
        <Link href="/app" className="px-2"><Logo /></Link>
        <nav className="mt-8 flex flex-col gap-0.5">
          {NAV.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className={cn("flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition", isActive(href) ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}>
              <Icon className="size-[18px]" /> {label}
            </Link>
          ))}
          <Link href="/app/import" className={cn("flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition", isActive("/app/import") ? "bg-muted font-medium" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}>
            <Upload className="size-[18px]" /> Import
          </Link>
        </nav>
        <div className="mt-auto flex items-center justify-between px-1">
          <form action="/auth/signout" method="post">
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

        <main className="mx-auto w-full max-w-5xl px-4 pb-32 pt-5 md:px-8 md:pt-8">
          {ready ? children : <Skeleton />}
        </main>
      </div>

      {/* Mobile tab bar */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 glass border-t md:hidden">
        <div className="grid grid-cols-5">
          {NAV.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className={cn("flex flex-col items-center gap-0.5 pt-2 text-[10px] font-medium", isActive(href) ? "text-foreground" : "text-muted-foreground")}>
              <Icon className={cn("size-[22px] transition", isActive(href) && "scale-110")} strokeWidth={isActive(href) ? 2.3 : 1.8} />
              {label}
            </Link>
          ))}
        </div>
      </nav>

      {/* Glowing FAB */}
      <button
        onClick={() => openComposer()}
        aria-label="Add transaction"
        className="brand-gradient fab-glow fixed bottom-[calc(env(safe-area-inset-bottom)+76px)] right-5 z-40 grid size-14 place-items-center rounded-full text-[#0b0b12] transition active:scale-90 md:bottom-8 md:right-8 md:size-16"
      >
        <Plus className="size-7" strokeWidth={2.4} />
      </button>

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
