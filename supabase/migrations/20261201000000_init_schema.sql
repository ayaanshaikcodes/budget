-- Budget: initial schema. Applied to project yeejjjhtytulgtvgofob on 2026-12-01.
create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  currency text not null default 'HKD',
  timezone text not null default 'Asia/Hong_Kong',
  monthly_budget numeric(12,2),
  monthly_income numeric(12,2),
  savings_goal_monthly numeric(12,2),
  notify_daily boolean not null default true,
  notify_weekly boolean not null default true,
  notify_monthly boolean not null default true,
  notify_budget boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  kind text not null check (kind in ('bank','savings','debit_card','credit_card','cash','ewallet','other')),
  parent_id uuid references public.accounts(id) on delete set null,
  opening_balance numeric(12,2) not null default 0,
  color text not null default '#7c7cff',
  aliases text[] not null default '{}',
  archived boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index accounts_user_idx on public.accounts(user_id);
create index accounts_parent_idx on public.accounts(parent_id);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  type text not null check (type in ('expense','income')),
  icon text not null default 'circle',
  color text not null default '#7c7cff',
  monthly_limit numeric(12,2) check (monthly_limit is null or monthly_limit >= 0),
  essential boolean not null default false,
  archived boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, type, name)
);
create index categories_user_idx on public.categories(user_id);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type text not null check (type in ('income','expense','transfer')),
  amount numeric(12,2) not null check (amount > 0),
  description text not null default '' check (char_length(description) <= 120),
  date date not null default (now() at time zone 'Asia/Hong_Kong')::date,
  category_id uuid references public.categories(id) on delete set null,
  account_id uuid not null references public.accounts(id) on delete restrict,
  to_account_id uuid references public.accounts(id) on delete restrict,
  tags text[] not null default '{}',
  notes text check (notes is null or char_length(notes) <= 1000),
  source text not null default 'manual' check (source in ('manual','shortcut','import')),
  import_hash text,
  created_at timestamptz not null default now(),
  constraint transfer_shape check (
    (type = 'transfer' and to_account_id is not null and to_account_id <> account_id and category_id is null)
    or (type <> 'transfer' and to_account_id is null)
  )
);
create index transactions_user_date_idx on public.transactions(user_id, date desc);
create index transactions_category_idx on public.transactions(category_id);
create index transactions_account_idx on public.transactions(account_id);
create index transactions_to_account_idx on public.transactions(to_account_id);
create unique index transactions_import_hash_idx on public.transactions(user_id, import_hash) where import_hash is not null;

create table public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  emoji text not null default '🎯',
  target_amount numeric(12,2) not null check (target_amount > 0),
  saved_amount numeric(12,2) not null default 0 check (saved_amount >= 0),
  target_date date,
  created_at timestamptz not null default now()
);
create index savings_goals_user_idx on public.savings_goals(user_id);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions(user_id);

-- iPhone Shortcut keys: only a SHA-256 hash is stored.
create table public.api_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null default 'iPhone Shortcut',
  token_hash text not null unique,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);
create index api_tokens_user_idx on public.api_tokens(user_id);

alter table public.profiles enable row level security;
alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.savings_goals enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.api_tokens enable row level security;

create policy "own profile select" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own profile update" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

do $$
declare t text;
begin
  foreach t in array array['accounts','categories','savings_goals','push_subscriptions','api_tokens'] loop
    execute format('create policy "own rows" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

create or replace function private.owns_account(a uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select a is null or exists (select 1 from public.accounts where id = a and user_id = (select auth.uid()));
$$;
create or replace function private.owns_category(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select c is null or exists (select 1 from public.categories where id = c and user_id = (select auth.uid()));
$$;
grant usage on schema private to authenticated;
grant execute on function private.owns_account(uuid), private.owns_category(uuid) to authenticated;

create policy "own tx select" on public.transactions for select to authenticated using (user_id = (select auth.uid()));
create policy "own tx delete" on public.transactions for delete to authenticated using (user_id = (select auth.uid()));
create policy "own tx insert" on public.transactions for insert to authenticated with check (
  user_id = (select auth.uid()) and private.owns_account(account_id) and private.owns_account(to_account_id) and private.owns_category(category_id));
create policy "own tx update" on public.transactions for update to authenticated using (user_id = (select auth.uid())) with check (
  user_id = (select auth.uid()) and private.owns_account(account_id) and private.owns_account(to_account_id) and private.owns_category(category_id));

-- Seed defaults for every new user
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare cur uuid;
begin
  insert into public.profiles (id, display_name) values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)));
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
create trigger on_auth_user_created after insert on auth.users for each row execute function private.handle_new_user();
revoke execute on function private.handle_new_user() from public, anon, authenticated;

-- Shared secret for the daily cron (value set out-of-band; never committed)
create table private.app_secrets (key text primary key, value text not null);
revoke all on all tables in schema private from anon, authenticated;

-- iPhone Shortcut ingest: authenticated by key hash, callable without a session.
create or replace function public.ingest_shortcut(p_token text, p_amount numeric, p_merchant text, p_card text, p_type text default 'expense')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid; acc uuid; cat uuid; tx uuid; m text := left(coalesce(trim(p_merchant),''), 120); c text := lower(coalesce(trim(p_card),''));
begin
  if p_token is null or length(p_token) < 24 then raise exception 'invalid token'; end if;
  select user_id into uid from public.api_tokens where token_hash = encode(extensions.digest(p_token,'sha256'),'hex');
  if uid is null then raise exception 'invalid token'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 1000000 then raise exception 'invalid amount'; end if;
  if p_type not in ('expense','income') then p_type := 'expense'; end if;
  update public.api_tokens set last_used_at = now() where token_hash = encode(extensions.digest(p_token,'sha256'),'hex');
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
    select id into cat from public.categories where user_id = uid and type = p_type and name = case when lower(m) ~ '(mtr|kmb|citybus|bus|ferry|minibus|taxi|港鐵|巴士)' then 'Transport' else 'Other' end limit 1;
  end if;
  insert into public.transactions (user_id, type, amount, description, date, category_id, account_id, source, tags)
  values (uid, p_type, round(p_amount,2), m, (now() at time zone 'Asia/Hong_Kong')::date, cat, acc, 'shortcut', '{auto}')
  returning id into tx;
  return jsonb_build_object('ok', true, 'id', tx);
end $$;
revoke all on function public.ingest_shortcut(text,numeric,text,text,text) from public;
grant execute on function public.ingest_shortcut(text,numeric,text,text,text) to anon, authenticated;

-- Daily digest for push notifications (secret-gated)
create or replace function public.cron_digest(p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare res jsonb; today date := (now() at time zone 'Asia/Hong_Kong')::date;
begin
  if p_secret is null or not exists (select 1 from private.app_secrets where key = 'cron' and value = p_secret) then
    raise exception 'forbidden';
  end if;
  select coalesce(jsonb_agg(u), '[]'::jsonb) into res from (
    select p.id as user_id, p.notify_daily, p.notify_weekly, p.notify_monthly, p.notify_budget, p.monthly_budget,
      (select count(*) from public.transactions t where t.user_id = p.id and t.date = today) as today_count,
      (select coalesce(sum(amount),0) from public.transactions t where t.user_id = p.id and t.type='expense' and t.date = today) as today_spend,
      (select coalesce(sum(amount),0) from public.transactions t where t.user_id = p.id and t.type='expense' and t.date > today - 7) as week_spend,
      (select coalesce(sum(amount),0) from public.transactions t where t.user_id = p.id and t.type='expense' and t.date > today - 14 and t.date <= today - 7) as prev_week_spend,
      (select coalesce(sum(amount),0) from public.transactions t where t.user_id = p.id and t.type='expense' and t.date >= date_trunc('month', today)::date) as month_spend,
      (select coalesce(sum(amount),0) from public.transactions t where t.user_id = p.id and t.type='expense' and t.date >= (date_trunc('month', today) - interval '1 month')::date and t.date < date_trunc('month', today)::date) as last_month_spend,
      (select coalesce(sum(amount),0) from public.transactions t where t.user_id = p.id and t.type='income' and t.date >= (date_trunc('month', today) - interval '1 month')::date and t.date < date_trunc('month', today)::date) as last_month_income,
      (select coalesce(jsonb_agg(jsonb_build_object('name', c.name, 'spent', s.spent, 'limit', c.monthly_limit)), '[]'::jsonb)
         from public.categories c join lateral (
           select coalesce(sum(t.amount),0) spent from public.transactions t
           where t.category_id = c.id and t.type='expense' and t.date >= date_trunc('month', today)::date) s on true
         where c.user_id = p.id and c.monthly_limit > 0 and s.spent >= c.monthly_limit * 0.8) as over_limits,
      (select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)) from public.push_subscriptions s where s.user_id = p.id) as subs
    from public.profiles p
    where exists (select 1 from public.push_subscriptions s where s.user_id = p.id)
  ) u;
  return jsonb_build_object('today', today, 'dow', extract(isodow from today), 'dom', extract(day from today), 'users', res);
end $$;
revoke all on function public.cron_digest(text) from public, authenticated;
grant execute on function public.cron_digest(text) to anon;

create or replace function public.cron_remove_subscription(p_secret text, p_endpoint text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_secret is null or not exists (select 1 from private.app_secrets where key = 'cron' and value = p_secret) then
    raise exception 'forbidden';
  end if;
  delete from public.push_subscriptions where endpoint = p_endpoint;
end $$;
revoke all on function public.cron_remove_subscription(text,text) from public, authenticated;
grant execute on function public.cron_remove_subscription(text,text) to anon;
