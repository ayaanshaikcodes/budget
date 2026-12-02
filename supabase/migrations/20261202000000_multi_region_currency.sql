-- Multi-region / multi-currency support. Applied 2026-12-02.
-- * profiles.region; signup picks currency + time zone from the chosen region
-- * region-specific default accounts (HK keeps Octopus/HSBC/FPS)
-- * ingest_shortcut + cron_digest use each user's own time zone
-- * hourly pg_cron job calls /api/cron; only users at 9 PM local time are notified

alter table public.profiles add column if not exists region text not null default 'HK';

create or replace function private.region_defaults(p_region text, out currency text, out timezone text)
language sql immutable set search_path = '' as $$
  select coalesce(r.c, 'HKD'), coalesce(r.tz, 'Asia/Hong_Kong') from (values
    ('HK','HKD','Asia/Hong_Kong'),('SG','SGD','Asia/Singapore'),('MY','MYR','Asia/Kuala_Lumpur'),('ID','IDR','Asia/Jakarta'),
    ('PH','PHP','Asia/Manila'),('TH','THB','Asia/Bangkok'),('IN','INR','Asia/Kolkata'),('CN','CNY','Asia/Shanghai'),
    ('TW','TWD','Asia/Taipei'),('JP','JPY','Asia/Tokyo'),('KR','KRW','Asia/Seoul'),('AE','AED','Asia/Dubai'),
    ('SA','SAR','Asia/Riyadh'),('PK','PKR','Asia/Karachi'),('GB','GBP','Europe/London'),('EU','EUR','Europe/Berlin'),
    ('CH','CHF','Europe/Zurich'),('US','USD','America/New_York'),('CA','CAD','America/Toronto'),('AU','AUD','Australia/Sydney'),
    ('NZ','NZD','Pacific/Auckland')
  ) as r(code, c, tz) right join (select 1) one on r.code = upper(p_region);
$$;

create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  cur uuid;
  reg text := upper(coalesce(nullif(new.raw_user_meta_data->>'region',''), 'HK'));
  d record;
begin
  select * into d from private.region_defaults(reg);
  if d.currency is null or (select count(*) from (values ('HK'),('SG'),('MY'),('ID'),('PH'),('TH'),('IN'),('CN'),('TW'),('JP'),('KR'),('AE'),('SA'),('PK'),('GB'),('EU'),('CH'),('US'),('CA'),('AU'),('NZ')) v(c) where v.c = reg) = 0 then
    reg := 'HK';
    select * into d from private.region_defaults(reg);
  end if;
  insert into public.profiles (id, display_name, region, currency, timezone)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)), reg, d.currency, d.timezone);

  if reg = 'HK' then
    insert into public.accounts (user_id, name, kind, color, aliases, sort) values
      (new.id, 'HSBC One Current', 'bank', '#db0011', '{"HSBC Current"}', 1)
    returning id into cur;
    insert into public.accounts (user_id, name, kind, parent_id, color, aliases, sort) values
      (new.id, 'Octopus', 'ewallet', null, '#f5a623', '{"Octopus","八達通"}', 0),
      (new.id, 'HSBC Mastercard Debit', 'debit_card', cur, '#eb001b', '{"Mastercard","HSBC Debit","Debit"}', 2),
      (new.id, 'HSBC One Savings', 'savings', null, '#b8000e', '{"HSBC Savings"}', 3),
      (new.id, 'HSBC Main Account', 'bank', null, '#8a0a12', '{"HSBC"}', 4),
      (new.id, 'FPS', 'other', cur, '#0ea5e9', '{"FPS","轉數快"}', 5),
      (new.id, 'Cash', 'cash', null, '#22c55e', '{"Cash"}', 6);
  else
    insert into public.accounts (user_id, name, kind, color, aliases, sort) values
      (new.id, 'Main bank account', 'bank', '#6366f1', '{"Bank","Current","Checking"}', 0)
    returning id into cur;
    insert into public.accounts (user_id, name, kind, parent_id, color, aliases, sort) values
      (new.id, 'Debit card', 'debit_card', cur, '#0ea5e9', '{"Debit","Visa Debit","Mastercard Debit"}', 1),
      (new.id, 'Credit card', 'credit_card', null, '#a855f7', '{"Credit","Visa","Mastercard","Amex"}', 2),
      (new.id, 'Savings account', 'savings', null, '#14b8a6', '{"Savings"}', 3),
      (new.id, 'Cash', 'cash', null, '#22c55e', '{"Cash"}', 4);
  end if;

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

create or replace function public.ingest_shortcut(p_token text, p_amount numeric, p_merchant text, p_card text, p_type text default 'expense')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid; acc uuid; cat uuid; tx uuid; tz text;
  m text := left(coalesce(trim(p_merchant),''), 120); c text := lower(coalesce(trim(p_card),''));
begin
  if p_token is null or length(p_token) < 24 then raise exception 'invalid token'; end if;
  select user_id into uid from public.api_tokens where token_hash = encode(extensions.digest(p_token,'sha256'),'hex');
  if uid is null then raise exception 'invalid token'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 100000000 then raise exception 'invalid amount'; end if;
  if p_type not in ('expense','income') then p_type := 'expense'; end if;
  update public.api_tokens set last_used_at = now() where token_hash = encode(extensions.digest(p_token,'sha256'),'hex');
  select coalesce(timezone, 'Asia/Hong_Kong') into tz from public.profiles where id = uid;
  select a.id into acc from public.accounts a
   where a.user_id = uid and not a.archived and c <> '' and (
     lower(a.name) = c or position(lower(a.name) in c) > 0 or position(c in lower(a.name)) > 0
     or exists (select 1 from unnest(a.aliases) al where position(lower(al) in c) > 0))
   order by (lower(a.name) = c) desc, length(a.name) desc limit 1;
  if acc is null then
    select id into acc from public.accounts where user_id = uid and not archived order by sort limit 1;
  end if;
  if acc is null then raise exception 'no accounts'; end if;
  select category_id into cat from public.transactions
   where user_id = uid and type = p_type and category_id is not null and lower(description) = lower(m)
   order by date desc, created_at desc limit 1;
  if cat is null then
    select id into cat from public.categories where user_id = uid and type = p_type and name = case
      when lower(m) ~ '(mtr|kmb|citybus|bus|ferry|minibus|taxi|metro|subway|tube|tfl|rail|train|transit|uber|lyft|grab|港鐵|巴士)' then 'Transport'
      else 'Other' end limit 1;
  end if;
  insert into public.transactions (user_id, type, amount, description, date, category_id, account_id, source, tags)
  values (uid, p_type, round(p_amount,2), m, (now() at time zone tz)::date, cat, acc, 'shortcut', '{auto}')
  returning id into tx;
  return jsonb_build_object('ok', true, 'id', tx);
end $$;
revoke all on function public.ingest_shortcut(text,numeric,text,text,text) from public;
grant execute on function public.ingest_shortcut(text,numeric,text,text,text) to anon, authenticated;

drop function if exists public.cron_digest(text);
create or replace function public.cron_digest(p_secret text, p_hour int default 21)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare res jsonb;
begin
  if p_secret is null or not exists (select 1 from private.app_secrets where key = 'cron' and value = p_secret) then
    raise exception 'forbidden';
  end if;
  select coalesce(jsonb_agg(u), '[]'::jsonb) into res from (
    select p.id as user_id, p.currency, p.region, p.notify_daily, p.notify_weekly, p.notify_monthly, p.notify_budget, p.monthly_budget,
      extract(isodow from l.today) as dow, extract(day from l.today) as dom,
      (select count(*) from public.transactions t where t.user_id = p.id and t.date = l.today) as today_count,
      (select coalesce(sum(amount),0) from public.transactions t where t.user_id = p.id and t.type='expense' and t.date = l.today) as today_spend,
      (select coalesce(sum(amount),0) from public.transactions t where t.user_id = p.id and t.type='expense' and t.date > l.today - 7 and t.date <= l.today) as week_spend,
      (select coalesce(sum(amount),0) from public.transactions t where t.user_id = p.id and t.type='expense' and t.date > l.today - 14 and t.date <= l.today - 7) as prev_week_spend,
      (select coalesce(sum(amount),0) from public.transactions t where t.user_id = p.id and t.type='expense' and t.date >= date_trunc('month', l.today)::date and t.date <= l.today) as month_spend,
      (select coalesce(sum(amount),0) from public.transactions t where t.user_id = p.id and t.type='expense' and t.date >= (date_trunc('month', l.today) - interval '1 month')::date and t.date < date_trunc('month', l.today)::date) as last_month_spend,
      (select coalesce(sum(amount),0) from public.transactions t where t.user_id = p.id and t.type='income' and t.date >= (date_trunc('month', l.today) - interval '1 month')::date and t.date < date_trunc('month', l.today)::date) as last_month_income,
      (select coalesce(jsonb_agg(jsonb_build_object('name', c.name, 'spent', s.spent, 'limit', c.monthly_limit)), '[]'::jsonb)
         from public.categories c join lateral (
           select coalesce(sum(t.amount),0) spent from public.transactions t
           where t.category_id = c.id and t.type='expense' and t.date >= date_trunc('month', l.today)::date and t.date <= l.today) s on true
         where c.user_id = p.id and c.monthly_limit > 0 and s.spent >= c.monthly_limit * 0.8) as over_limits,
      (select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)) from public.push_subscriptions s where s.user_id = p.id) as subs
    from public.profiles p
    cross join lateral (select (now() at time zone coalesce(nullif(p.timezone,''), 'Asia/Hong_Kong'))::date as today,
                               extract(hour from now() at time zone coalesce(nullif(p.timezone,''), 'Asia/Hong_Kong'))::int as hr) l
    where l.hr = p_hour and exists (select 1 from public.push_subscriptions s where s.user_id = p.id)
  ) u;
  return jsonb_build_object('users', res);
end $$;
revoke all on function public.cron_digest(text,int) from public, authenticated;
grant execute on function public.cron_digest(text,int) to anon;

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create or replace function private.call_reminder_endpoint() returns void
language plpgsql security definer set search_path = '' as $$
declare s text;
begin
  select value into s from private.app_secrets where key = 'cron';
  if s is null then return; end if;
  perform net.http_get(
    url := 'https://budget-khaki-eta.vercel.app/api/cron',
    headers := jsonb_build_object('Authorization', 'Bearer ' || s),
    timeout_milliseconds := 20000
  );
end $$;
revoke execute on function private.call_reminder_endpoint() from public, anon, authenticated;
select cron.schedule('budget-hourly-reminders', '0 * * * *', $$select private.call_reminder_endpoint()$$);
