import Papa from "papaparse";

export type DateOrder = "DMY" | "MDY" | "YMD";
export type Mapping = {
  date: number;
  description: number;
  amount: number | null; // single signed column
  debit: number | null; // withdrawals (money out)
  credit: number | null; // deposits (money in)
  dateOrder: DateOrder;
  flipSign: boolean;
};

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

export function parseDate(raw: string, order: DateOrder): string | null {
  const s = raw.trim();
  if (!s) return null;
  // 01Dec2026, 01 Dec 2026, 1-Dec-26
  let m = s.match(/^(\d{1,2})[\s\-/]?([A-Za-z]{3})[a-z]*[\s\-/,]?(\d{2,4})/);
  if (m) {
    const mon = MONTHS[m[2].toLowerCase()];
    if (!mon) return null;
    return fmt(normYear(m[3]), mon, Number(m[1]));
  }
  // Dec 1, 2026
  m = s.match(/^([A-Za-z]{3})[a-z]*\s+(\d{1,2}),?\s+(\d{4})/);
  if (m && MONTHS[m[1].toLowerCase()]) return fmt(Number(m[3]), MONTHS[m[1].toLowerCase()], Number(m[2]));
  m = s.match(/^(\d{1,4})[./\-](\d{1,2})[./\-](\d{1,4})/);
  if (!m) return null;
  const [a, b, c] = [m[1], m[2], m[3]];
  if (a.length === 4) return fmt(Number(a), Number(b), Number(c));
  if (order === "MDY") return fmt(normYear(c), Number(a), Number(b));
  return fmt(normYear(c), Number(b), Number(a));
}
const normYear = (y: string) => (y.length === 2 ? 2000 + Number(y) : Number(y));
function fmt(y: number, m: number, d: number) {
  if (!(y > 1990 && y < 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function parseAmount(raw: string | undefined): number | null {
  if (raw == null) return null;
  let s = String(raw).trim();
  if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (/\b(DR|D)$/i.test(s)) { neg = true; s = s.replace(/\b(DR|D)$/i, ""); }
  if (/\b(CR|C)$/i.test(s)) s = s.replace(/\b(CR|C)$/i, "");
  s = s.replace(/[A-Z]{3}|[A-Z]{0,3}[$€£¥₹₩฿₱₫]|,|\s/gi, "");
  if (s.startsWith("-")) { neg = !neg; s = s.slice(1); }
  if (s.startsWith("+")) s = s.slice(1);
  const n = Number(s);
  if (!isFinite(n) || s === "") return null;
  return neg ? -n : n;
}

export function readCSV(text: string): string[][] {
  const res = Papa.parse<string[]>(text.replace(/^﻿/, ""), { skipEmptyLines: "greedy" });
  return (res.data as string[][]).filter((r) => r.some((c) => String(c).trim() !== ""));
}

/** Find the header row (if any) and guess a column mapping. */
export function detect(rows: string[][]): { headerIndex: number; headers: string[]; mapping: Mapping } {
  let headerIndex = -1;
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const joined = rows[i].join(" ").toLowerCase();
    if (/date/.test(joined) && /(desc|detail|particular|narrative|transaction|merchant|payee)/.test(joined)) { headerIndex = i; break; }
  }
  const width = Math.max(...rows.slice(0, 50).map((r) => r.length));
  const headers = headerIndex >= 0 ? rows[headerIndex].map((h, i) => h.trim() || `Column ${i + 1}`) : Array.from({ length: width }, (_, i) => `Column ${i + 1}`);
  const body = rows.slice(headerIndex + 1, headerIndex + 60);
  const lower = headers.map((h) => h.toLowerCase());
  const find = (re: RegExp) => lower.findIndex((h) => re.test(h));

  let date = find(/date/);
  if (date < 0) date = scoreCol(body, width, (v) => !!parseDate(v, "DMY"));
  let description = find(/(desc|detail|particular|narrative|merchant|payee|transaction)/);
  if (description < 0 || description === date) {
    let best = -1, len = 0;
    for (let c = 0; c < width; c++) {
      if (c === date) continue;
      const avg = body.reduce((s, r) => s + (parseAmount(r[c]) === null ? String(r[c] ?? "").length : 0), 0) / Math.max(1, body.length);
      if (avg > len) { len = avg; best = c; }
    }
    description = best;
  }
  let debit: number | null = find(/(withdraw|debit|money out|paid out|dr\b)/);
  let credit: number | null = find(/(deposit|credit|money in|paid in|cr\b)/);
  let amount: number | null = find(/amount/);
  if (debit < 0) debit = null;
  if (credit < 0) credit = null;
  if (amount < 0) amount = null;
  if (debit !== null && credit !== null) amount = null;
  if (amount === null && (debit === null || credit === null)) {
    const numeric = Array.from({ length: width }, (_, c) => c).filter((c) => c !== date && c !== description && body.filter((r) => parseAmount(r[c]) !== null).length >= body.length * 0.6);
    amount = numeric[0] ?? null; // first numeric column (balance is usually last)
    debit = credit = null;
  }
  // date order: if any first-part > 12, DMY; if any second-part > 12, MDY
  let order: DateOrder = "DMY";
  for (const r of body) {
    const m = String(r[date] ?? "").match(/^(\d{1,2})[./\-](\d{1,2})[./\-]\d{2,4}/);
    if (m && Number(m[2]) > 12) { order = "MDY"; break; }
    if (m && Number(m[1]) > 12) { order = "DMY"; break; }
    if (/^\d{4}/.test(String(r[date] ?? ""))) { order = "YMD"; break; }
  }
  return { headerIndex, headers, mapping: { date, description, amount, debit, credit, dateOrder: order, flipSign: false } };
}

function scoreCol(body: string[][], width: number, ok: (v: string) => boolean) {
  let best = 0, score = -1;
  for (let c = 0; c < width; c++) {
    const s = body.filter((r) => ok(String(r[c] ?? ""))).length;
    if (s > score) { score = s; best = c; }
  }
  return best;
}

export type ParsedRow = { date: string; description: string; amount: number; type: "income" | "expense"; raw: string[] };

export function applyMapping(rows: string[][], headerIndex: number, m: Mapping): { ok: ParsedRow[]; skipped: number } {
  const ok: ParsedRow[] = [];
  let skipped = 0;
  for (const r of rows.slice(headerIndex + 1)) {
    const date = parseDate(String(r[m.date] ?? ""), m.dateOrder);
    let signed: number | null = null;
    if (m.amount !== null) signed = parseAmount(r[m.amount]);
    else {
      const out = m.debit !== null ? parseAmount(r[m.debit]) : null;
      const inn = m.credit !== null ? parseAmount(r[m.credit]) : null;
      if (out) signed = -Math.abs(out);
      else if (inn) signed = Math.abs(inn);
    }
    if (signed !== null && m.flipSign) signed = -signed;
    const description = String(r[m.description] ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
    if (!date || signed === null || signed === 0 || /opening balance|closing balance|balance b\/f|balance c\/f/i.test(description)) {
      skipped++;
      continue;
    }
    ok.push({ date, description, amount: Math.round(Math.abs(signed) * 100) / 100, type: signed < 0 ? "expense" : "income", raw: r });
  }
  return { ok, skipped };
}

/** Normalise bank descriptions into a friendlier merchant name. */
export function cleanMerchant(d: string) {
  return d
    .replace(/\b(POS|EPS|VISA|MASTERCARD|MC|DEBIT|PURCHASE|CARD\s*\d+|\d{6,}|HK\s*HKG|HONG KONG|HKG|HK)\b/gi, " ")
    .replace(/\s{2,}/g, " ")
    .trim()
    .replace(/\b([A-Z])([A-Z]+)\b/g, (_, a, b) => a + b.toLowerCase()) || d;
}
