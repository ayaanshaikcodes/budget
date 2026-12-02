-- 2026-12-02: HSBC Mastercard Debit is its own account (own balance/activity) rather than drawing from HSBC.
-- New Hong Kong sign-ups get it standalone (see seed_accounts in 20261202020000); existing accounts:
update public.accounts set parent_id = null where name = 'HSBC Mastercard Debit' and parent_id is not null;
