# Budget

**Know where your money goes. Decide where it should go.**

A minimalist, mobile-first personal finance PWA for any currency. Each user picks a main region
(e.g. Hong Kong, UK, Singapore, India, US…), which sets their currency, time zone and number format. All three can be changed separately later.
Apple Wallet auto-logging works via iPhone Shortcuts.

Stack: Next.js 16 (App Router, TypeScript) · Tailwind CSS v4 + shadcn/ui-style components · Supabase (Auth + Postgres + RLS) · Vercel (hosting + cron) · Web Push.

## Features
- **Dashboard**: monthly income, total expenses, remaining budget and savings rate, compared with the same point last period. Also spending vs. category limits, monthly pace chart, 6-month income vs. expenses, recent transactions, and week/month filters.
- **Quick add**: a glowing **+** button (or press `n`). Remembers your usual categories and accounts, suggests categories from your own history and HK merchants (MTR, Wellcome, Café de Coral…), repeats recent transactions in one tap, and duplicates any transaction.
- **Income / Expense / Transfer**: transfers (Octopus top-ups, card repayments, moving money to savings) never count as spending. Debit cards and FPS are *payment methods* that draw from a parent bank account, so nothing is double-counted.
- **Budgets & insights**: overall and per-category monthly limits with warnings at 80% and alerts at 100%. Also flags categories running hot vs. your 3-month average, repeat small purchases, recurring subscriptions, and pace to budget. Includes a monthly summary vs. last month, a monthly savings goal, and named savings goals.
- **Accounts**: balances (opening balance + logged activity), with per-account activity.
- **CSV import**: works with HSBC or any bank. Auto-detects columns (signed amount or withdrawal/deposit columns) and date format, tidies merchant names, suggests categories, and flags and skips duplicates. You review before anything is saved.
- **Regions & currencies**: 21 regions and 35+ currencies. New accounts get region-appropriate defaults: Octopus, HSBC (with Mastercard Debit and FPS), AlipayHK and cash for Hong Kong, and generic bank/debit/credit/savings/cash elsewhere.
- **Notifications** (Web Push): 9 PM nightly check-in in each user's own time zone, Sunday weekly summary, monthly report on the 1st, and budget limit alerts.
- **Export**: transactions as CSV, full backup as JSON.
- **PWA**: installable on iPhone (Add to Home Screen), dark/light/auto themes, custom app icon.

## Automatic tracking: what's actually possible (researched Dec 2026)
| Source | Official API for a personal app? | What Budget does |
|---|---|---|
| **Apple Wallet / Apple Pay** | **FinanceKit** exists, but it's a native-iOS-only framework that needs an Apple entitlement, and it only covers Apple Card/Cash/Savings in the US (plus UK Open Banking accounts). It is not available for HK cards or from a web app. | **Shortcuts "Wallet" (iOS 17–18: "Transaction") automation.** It fires when you tap a Wallet card and POSTs amount, merchant and card to `/api/shortcut`. Setup steps are in Settings → Auto-tracking. |
| **HSBC Hong Kong** | HKMA Open API Phase III (account info) exists, but access is for **registered Third-Party Service Providers** under bilateral agreements with the bank. It's not available to individuals. | **CSV import** of HSBC transaction history, plus Shortcut logging for card taps. |
| **Octopus** | No public transaction API. | Octopus in Apple Wallet can trigger the same Shortcuts automation. You can also log top-ups as transfers from your bank/card. |

Budget never asks for or stores bank passwords and does not scrape bank websites.

The Shortcut endpoint authenticates with a per-device key. Only its SHA-256 hash is stored, and you can revoke it in Settings.

## Development
```bash
cp .env.example .env.local   # fill in values
npm install
npm run dev
```
Environment variables:
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`: generate with `npx web-push generate-vapid-keys`.
- `CRON_SECRET`: must equal the `cron` row in `private.app_secrets` in the database.

Database schema, RLS policies, the signup seeding trigger and the token- or secret-gated RPCs (`ingest_shortcut`, `cron_digest`) are in `supabase/migrations/`.

Reminders run from a Supabase `pg_cron` job every hour. It calls `/api/cron`, which only notifies users whose local time is 9 PM.

## Notes on iPhone notifications
Web Push works on iOS/iPadOS **16.4+ only after the app is added to the Home Screen** and opened from there. Reminders are triggered hourly by Supabase `pg_cron` + `pg_net` and sent at 9 PM in each user's time zone.
