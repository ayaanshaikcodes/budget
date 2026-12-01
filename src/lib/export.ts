import type { Account, Category, Transaction } from "./types";

const esc = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCSV(txs: Transaction[], accounts: Account[], categories: Category[]) {
  const acc = new Map(accounts.map((a) => [a.id, a.name]));
  const cat = new Map(categories.map((c) => [c.id, c.name]));
  const head = ["date", "type", "amount_hkd", "description", "category", "account", "to_account", "tags", "notes", "source"];
  const rows = txs.map((t) => [t.date, t.type, t.amount.toFixed(2), t.description, t.category_id ? cat.get(t.category_id) : "", acc.get(t.account_id), t.to_account_id ? acc.get(t.to_account_id) : "", (t.tags ?? []).join(" "), t.notes ?? "", t.source]);
  return [head, ...rows].map((r) => r.map(esc).join(",")).join("\n");
}

export function download(name: string, content: string, type = "text/csv") {
  const blob = new Blob([content], { type: type + ";charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
