-- Google (OAuth) sign-in support. Applied 2026-12-02.
-- * account seeding split into private.seed_accounts so it can be re-run
-- * display name falls back to Google's full_name / name
-- * public.apply_signup_region(region): applies the region chosen on the sign-up form after an
--   OAuth sign-up (only for accounts < 15 min old with no transactions)

create or replace function private.seed_accounts(p_user uuid, p_region text) returns void
language plpgsql security definer set search_path = '' as $$
declare cur uuid;
begin
  if upper(p_region) = 'HK' then
    insert into public.accounts (user_id, name, kind, color, aliases, sort) values
      (p_user, 'HSBC One Current', 'bank', '#db0011', '{"HSBC Current"}', 1)
    returning id into cur;
    insert into public.accounts (user_id, name, kind, parent_id, color, aliases, sort) values
      (p_user, 'Octopus', 'ewallet', null, '#f5a623', '{"Octopus","八達通"}', 0),
      (p_user, 'HSBC Mastercard Debit', 'debit_card', cur, '#eb001b', '{"Mastercard","HSBC Debit","Debit"}', 2),
      (p_user, 'HSBC One Savings', 'savings', null, '#b8000e', '{"HSBC Savings"}', 3),
      (p_user, 'HSBC Main Account', 'bank', null, '#8a0a12', '{"HSBC"}', 4),
      (p_user, 'FPS', 'other', cur, '#0ea5e9', '{"FPS","轉數快"}', 5),
      (p_user, 'Cash', 'cash', null, '#22c55e', '{"Cash"}', 6);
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

create or replace function private.valid_region(p_region text) returns boolean
language sql immutable set search_path = '' as $$
  select upper(coalesce(p_region,'')) in ('HK','SG','MY','ID','PH','TH','IN','CN','TW','JP','KR','AE','SA','PK','GB','EU','CH','US','CA','AU','NZ');
$$;

create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  reg text := upper(coalesce(nullif(new.raw_user_meta_data->>'region',''), 'HK'));
  d record;
begin
  if not private.valid_region(reg) then reg := 'HK'; end if;
  select * into d from private.region_defaults(reg);
  insert into public.profiles (id, display_name, region, currency, timezone)
  values (new.id,
          coalesce(nullif(new.raw_user_meta_data->>'display_name',''), nullif(new.raw_user_meta_data->>'full_name',''), nullif(new.raw_user_meta_data->>'name',''), split_part(new.email,'@',1)),
          reg, d.currency, d.timezone);
  perform private.seed_accounts(new.id, reg);
  insert into public.categories (user_id, name, type, icon, color, essential, sort) values
    (new.id,'Food & Dining','expense','utensils','#f97316',false,0),
    (new.id,'Transport','expense','train-front','#3b82f6',true,1),
    (new.id,'Shopping','expense','shopping-bag','#ec4899',false,2),
    (new.id,'Groceries','expense','shopping-basket','#22c55e',true,3),
    (new.id,'Entertainment','expense','clapperboard','#a855f7',false,4),
    (new.id,'Subscriptions','expense','repeat','#06b6d4',false,5),
    (new.id,'Education','expense','graduation-cap','#6366f1',true,6),
    (new.id,'Travel','expense','plane','#14b8a6',false,7),
    (new.id,'Health & Fitness','expense','heart-pulse','#ef4444',true,8),
    (new.id,'Bills & Utilities','expense','receipt','#eab308',true,9),
    (new.id,'Personal Care','expense','sparkles','#f472b6',false,10),
    (new.id,'Other','expense','circle-dashed','#94a3b8',false,11),
    (new.id,'Allowance','income','hand-coins','#22c55e',false,0),
    (new.id,'Part-time Job','income','briefcase','#3b82f6',false,1),
    (new.id,'Salary','income','building-2','#6366f1',false,2),
    (new.id,'Freelance','income','laptop','#a855f7',false,3),
    (new.id,'Gifts','income','gift','#ec4899',false,4),
    (new.id,'Other','income','circle-dashed','#94a3b8',false,5);
  return new;
end $$;
revoke execute on function private.handle_new_user() from public, anon, authenticated;

create or replace function public.apply_signup_region(p_region text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); reg text := upper(coalesce(p_region,'')); d record; cur_region text;
begin
  if uid is null or not private.valid_region(reg) then return false; end if;
  if not exists (select 1 from auth.users where id = uid and created_at > now() - interval '15 minutes') then return false; end if;
  if exists (select 1 from public.transactions where user_id = uid) then return false; end if;
  select region into cur_region from public.profiles where id = uid;
  if cur_region = reg then return true; end if;
  select * into d from private.region_defaults(reg);
  update public.profiles set region = reg, currency = d.currency, timezone = d.timezone where id = uid;
  delete from public.accounts where user_id = uid;
  perform private.seed_accounts(uid, reg);
  return true;
end $$;
revoke all on function public.apply_signup_region(text) from public, anon;
grant execute on function public.apply_signup_region(text) to authenticated;
