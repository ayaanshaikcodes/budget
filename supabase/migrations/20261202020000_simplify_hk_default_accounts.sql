-- Hong Kong defaults simplified (2026-12-02): one "HSBC" account (debit card + FPS draw from it),
-- plus Octopus, AlipayHK and Cash. Users add anything else themselves.
create or replace function private.seed_accounts(p_user uuid, p_region text) returns void
language plpgsql security definer set search_path = '' as $$
declare cur uuid;
begin
  if upper(p_region) = 'HK' then
    insert into public.accounts (user_id, name, kind, color, aliases, sort) values
      (p_user, 'HSBC', 'bank', '#db0011', '{"HSBC","HSBC One","HSBC Current","HSBC Savings"}', 1)
    returning id into cur;
    insert into public.accounts (user_id, name, kind, parent_id, color, aliases, sort) values
      (p_user, 'Octopus', 'ewallet', null, '#f5a623', '{"Octopus","八達通"}', 0),
      (p_user, 'HSBC Mastercard Debit', 'debit_card', null, '#eb001b', '{"Mastercard","HSBC Debit","Debit"}', 2),
      (p_user, 'FPS', 'other', cur, '#0ea5e9', '{"FPS","轉數快"}', 3),
      (p_user, 'AlipayHK', 'ewallet', null, '#1677ff', '{"AlipayHK","Alipay","支付寶"}', 4),
      (p_user, 'Cash', 'cash', null, '#22c55e', '{"Cash"}', 5);
  else
    insert into public.accounts (user_id, name, kind, color, aliases, sort) values
      (p_user, 'Main bank account', 'bank', '#6366f1', '{"Bank","Current","Checking"}', 0)
    returning id into cur;
    insert into public.accounts (user_id, name, kind, parent_id, color, aliases, sort) values
      (p_user, 'Debit card', 'debit_card', cur, '#0ea5e9', '{"Debit","Visa Debit","Mastercard Debit"}', 1),
      (p_user, 'Credit card', 'credit_card', null, '#a855f7', '{"Credit","Visa","Mastercard","Amex"}', 2),
      (p_user, 'Savings account', 'savings', null, '#14b8a6', '{"Savings"}', 3),
      (p_user, 'Cash', 'cash', null, '#22c55e', '{"Cash"}', 4);
  end if;
end $$;
revoke execute on function private.seed_accounts(uuid, text) from public, anon, authenticated;
