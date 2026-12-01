import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const TZ = "Asia/Hong_Kong";

/** Today's date in Hong Kong as YYYY-MM-DD. */
export function todayHK(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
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

const hkd = new Intl.NumberFormat("en-HK", { style: "currency", currency: "HKD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const hkd0 = new Intl.NumberFormat("en-HK", { style: "currency", currency: "HKD", maximumFractionDigits: 0 });

export function money(n: number, opts?: { compact?: boolean; sign?: boolean }) {
  const f = opts?.compact ? hkd0 : hkd;
  const s = f.format(Math.abs(n));
  if (opts?.sign && n > 0) return "+" + s;
  return n < 0 ? "−" + s : s;
}

export function prettyDate(iso: string) {
  const today = todayHK();
  if (iso === today) return "Today";
  if (iso === addDays(today, -1)) return "Yesterday";
  const d = new Date(iso + "T00:00:00Z");
  const sameYear = iso.slice(0, 4) === today.slice(0, 4);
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
