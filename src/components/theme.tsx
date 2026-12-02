"use client";
import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

export type ThemePref = "light" | "dark" | "system";

export const themeScript = `(function(){try{var p=localStorage.getItem('theme')||'system';var d=p==='dark'||(p==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

function apply(p: ThemePref) {
  const d = p === "dark" || (p === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  const root = document.documentElement;
  // Swap every colour in one frame: pause CSS transitions so buttons/cards don't fade behind the page.
  root.classList.add("theme-switching");
  root.classList.toggle("dark", d);
  root.style.colorScheme = d ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", d ? "#08080c" : "#f7f7f9");
  void root.offsetHeight; // flush styles with transitions off
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-switching")));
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

/** Which theme is actually showing (resolves "system" from the device). */
function useResolvedDark(pref: ThemePref) {
  const [dark, setDark] = React.useState(false);
  React.useEffect(() => {
    const el = document.documentElement;
    const on = () => setDark(el.classList.contains("dark"));
    on();
    const mo = new MutationObserver(on);
    mo.observe(el, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, [pref]);
  return dark;
}

/** Simple light/dark switch: shows a moon in light mode and a sun in dark mode. */
export function ThemeToggle({ className }: { className?: string }) {
  const { pref, set } = useTheme();
  const dark = useResolvedDark(pref);
  const Icon = dark ? Sun : Moon;
  const label = dark ? "Switch to light theme" : "Switch to dark theme";
  return (
    <button
      type="button"
      onClick={() => set(dark ? "light" : "dark")}
      className={cn("grid size-9 place-items-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground", className)}
      aria-label={label}
      title={label}
    >
      <Icon className="size-[18px]" />
    </button>
  );
}

export function ThemePicker() {
  const { pref, set } = useTheme();
  const dark = useResolvedDark(pref);
  const opts: { v: "light" | "dark"; label: string; Icon: typeof Sun }[] = [
    { v: "light", label: "Light", Icon: Sun },
    { v: "dark", label: "Dark", Icon: Moon },
  ];
  return (
    <div className="grid grid-cols-2 gap-2">
      {opts.map(({ v, label, Icon }) => {
        const active = v === "dark" ? dark : !dark;
        return (
          <button
            key={v}
            type="button"
            onClick={() => set(v)}
            className={cn("flex flex-col items-center gap-1.5 rounded-xl border p-3 text-sm transition", active ? "border-accent-2 bg-accent-2/10" : "hover:bg-muted")}
          >
            <Icon className="size-5" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
