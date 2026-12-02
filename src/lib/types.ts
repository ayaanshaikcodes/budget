export type TxType = "income" | "expense" | "transfer";
export type AccountKind = "bank" | "savings" | "debit_card" | "credit_card" | "cash" | "ewallet" | "other";

export interface Profile {
  id: string;
  display_name: string | null;
  region: string;
  currency: string;
  timezone: string;
  monthly_budget: number | null;
  monthly_income: number | null;
  savings_goal_monthly: number | null;
  notify_daily: boolean;
  notify_weekly: boolean;
  notify_monthly: boolean;
  notify_budget: boolean;
}

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  parent_id: string | null;
  opening_balance: number;
  color: string;
  aliases: string[];
  archived: boolean;
  sort: number;
}

export interface Category {
  id: string;
  name: string;
  type: "income" | "expense";
  icon: string;
  color: string;
  monthly_limit: number | null;
  essential: boolean;
  archived: boolean;
  sort: number;
}

export interface Transaction {
  id: string;
  type: TxType;
  amount: number;
  description: string;
  date: string; // YYYY-MM-DD
  category_id: string | null;
  account_id: string;
  to_account_id: string | null;
  tags: string[];
  notes: string | null;
  source: "manual" | "shortcut" | "import";
  import_hash: string | null;
  created_at: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  emoji: string;
  target_amount: number;
  saved_amount: number;
  target_date: string | null;
}

export type NewTransaction = Omit<Transaction, "id" | "created_at" | "source" | "import_hash"> & {
  source?: Transaction["source"];
  import_hash?: string | null;
};

export const ACCOUNT_KIND_LABEL: Record<AccountKind, string> = {
  bank: "Bank account",
  savings: "Savings account",
  debit_card: "Debit card",
  credit_card: "Credit card",
  cash: "Cash",
  ewallet: "Stored value / e-wallet",
  other: "Other",
};
