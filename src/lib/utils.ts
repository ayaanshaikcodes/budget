import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/* ---- Per-user money & time settings (set from the profile once it loads) ---- */
type MoneyConfig = { currency: string; timezone: string; locale: string };
let cfg: MoneyConfig = { currency: "HKD", timezone: "Asia/Hong_Kong", locale: "en-HK" };
const cache = new Map<string, Intl.NumberFormat>();

export function setMoneyConfig(next: Partial<MoneyConfig>) {
  cfg = { ...cfg, ...Object.fromEntries(Object.entries(next).filter(([, v]) => !!v)) };
  cache.clear();
}
export function getMoneyConfig() {
  return cfg;
}

function formatter(compact: boolean, short = false) {
  const key = `${compact}|${short}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const opts: Intl.NumberFormatOptions = { style: "currency", currency: cfg.currency, currencyDisplay: short ? "narrowSymbol" : "symbol", ...(compact ? { maximumFractionDigits: 0, minimumFractionDigits: 0 } : {}) };
  let f: Intl.NumberFormat;
  try {
    f = new Intl.NumberFormat(cfg.locale, opts);
  } catch {
    f = new Intl.NumberFormat("en", { ...opts, currency: "USD" });
  }
  cache.set(key, f);
  return f;
}

/** The currency symbol as it appears in amounts, e.g. "HK$", "£", "₹". */
export function currencySymbol() {
  return formatter(true).formatToParts(0).find((p) => p.type === "currency")?.value ?? cfg.currency;
}

/** Today's date in the user's time zone as YYYY-MM-DD. */
export function today(): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: cfg.timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/** Current hour (0–23) in the user's time zone. */
export function currentHour(): number {
  try {
    return Number(new Intl.DateTimeFormat("en-GB", { timeZone: cfg.timezone, hour: "numeric", hour12: false }).format(new Date())) % 24;
  } catch {
    return new Date().getHours();
  }
}

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function monthKey(iso: string) {
  return iso.slice(0, 7);
}

export function monthStart(iso: string) {
  return iso.slice(0, 7) + "-01";
}

export function shiftMonth(ym: string, n: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

export function daysInMonth(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Monday-based start of week for a date. */
export function weekStart(iso: string) {
  const d = new Date(iso + "T00:00:00Z");
  const dow = (d.getUTCDay() + 6) % 7;
  return addDays(iso, -dow);
}

/** Format an amount in the user's currency. `short` uses the narrow symbol ("$" instead of "HK$") for dense lists. */
/* ---- Privacy: hide amounts on screen ---- */
let amountsHidden = false;
export function setAmountsHidden(v: boolean) {
  amountsHidden = v;
}
export function areAmountsHidden() {
  return amountsHidden;
}

export function money(n: number, opts?: { compact?: boolean; sign?: boolean; short?: boolean }) {
  const f = formatter(!!opts?.compact, !!opts?.short);
  if (amountsHidden) {
    const sym = f.formatToParts(0).find((p) => p.type === "currency")?.value ?? "";
    return `${sym}••••`;
  }
  const s = f.format(Math.abs(n));
  if (opts?.sign && n > 0) return "+" + s;
  return n < 0 ? "−" + s : s;
}

export function prettyDate(iso: string) {
  const now = today();
  if (iso === now) return "Today";
  if (iso === addDays(now, -1)) return "Yesterday";
  const d = new Date(iso + "T00:00:00Z");
  const sameYear = iso.slice(0, 4) === now.slice(0, 4);
  return d.toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: sameYear ? undefined : "numeric" });
}

export function monthLabel(ym: string, short = false) {
  const d = new Date(ym + "-01T00:00:00Z");
  return d.toLocaleDateString("en-GB", { timeZone: "UTC", month: short ? "short" : "long", year: "numeric" });
}

export async function sha256Hex(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function randomToken(bytes = 32) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return Array.from(a).map((b) => b.toString(16).padStart(2, "0")).join("");
}
