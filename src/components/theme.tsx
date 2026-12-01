"use client";
import * as React from "react";
import { Moon, Sun, Monitor } from "lucide-react";
import { cn } from "@/lib/utils";

export type ThemePref = "light" | "dark" | "system";

export const themeScript = `(function(){try{var p=localStorage.getItem('theme')||'system';var d=p==='dark'||(p==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

function apply(p: ThemePref) {
  const d = p === "dark" || (p === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", d);
  document.documentElement.style.colorScheme = d ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", d ? "#08080c" : "#f7f7f9");
}

export function useTheme() {
  const [pref, setPref] = React.useState<ThemePref>("system");
  React.useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read persisted preference after hydration
      setPref((localStorage.getItem("theme") as ThemePref) || "system");
    } catch {}
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => apply(((() => { try { return localStorage.getItem("theme"); } catch { return null; } })() as ThemePref) || "system");
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const set = React.useCallback((p: ThemePref) => {
    try { localStorage.setItem("theme", p); } catch {}
    setPref(p);
    apply(p);
  }, []);
  return { pref, set };
}

export function ThemeToggle({ className }: { className?: string }) {
  const { pref, set } = useTheme();
  const next: Record<ThemePref, ThemePref> = { system: "light", light: "dark", dark: "system" };
  const Icon = pref === "dark" ? Moon : pref === "light" ? Sun : Monitor;
  return (
    <button
      type="button"
      onClick={() => set(next[pref])}
      className={cn("grid size-9 place-items-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground", className)}
      aria-label={`Theme: ${pref}`}
      title={`Theme: ${pref}`}
    >
      <Icon className="size-[18px]" />
    </button>
  );
}

export function ThemePicker() {
  const { pref, set } = useTheme();
  const opts: { v: ThemePref; label: string; Icon: typeof Sun }[] = [
    { v: "light", label: "Light", Icon: Sun },
    { v: "dark", label: "Dark", Icon: Moon },
    { v: "system", label: "Auto", Icon: Monitor },
  ];
  return (
    <div className="grid grid-cols-3 gap-2">
      {opts.map(({ v, label, Icon }) => (
        <button
          key={v}
          type="button"
          onClick={() => set(v)}
          className={cn("flex flex-col items-center gap-1.5 rounded-xl border p-3 text-sm transition", pref === v ? "border-accent-2 bg-accent-2/10" : "hover:bg-muted")}
        >
          <Icon className="size-5" />
          {label}
        </button>
      ))}
    </div>
  );
}
