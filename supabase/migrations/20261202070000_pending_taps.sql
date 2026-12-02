-- Wallet taps that arrived without an amount (Octopus/transit: fare unknown at the gate).
create table public.pending_taps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  card text not null default '',
  merchant text not null default '',
  account_id uuid references public.accounts(id) on delete set null,
  tapped_at timestamptz not null default now()
);
create index pending_taps_user_idx on public.pending_taps(user_id, tapped_at desc);
create index pending_taps_account_idx on public.pending_taps(account_id);
alter table public.pending_taps enable row level security;
create policy "own pending taps select" on public.pending_taps for select to authenticated using (user_id = (select auth.uid()));
create policy "own pending taps delete" on public.pending_taps for delete to authenticated using (user_id = (select auth.uid()));

create or replace function public.record_pending_tap(p_token text, p_card text, p_merchant text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid; acc uuid; c text := lower(coalesce(trim(p_card),'')); subs jsonb; pid uuid;
begin
  if p_token is null or length(p_token) < 24 then raise exception 'invalid token'; end if;
  select user_id into uid from public.api_tokens where token_hash = encode(extensions.digest(p_token,'sha256'),'hex');
  if uid is null then raise exception 'invalid token'; end if;
  update public.api_tokens set last_used_at = now() where token_hash = encode(extensions.digest(p_token,'sha256'),'hex');
  if c <> '' then
    select a.id into acc from public.accounts a
     where a.user_id = uid and not a.archived and (
       lower(a.name) = c or position(lower(a.name) in c) > 0 or position(c in lower(a.name)) > 0
       or exists (select 1 from unnest(a.aliases) al where position(lower(al) in c) > 0))
     order by (lower(a.name) = c) desc, length(a.name) desc limit 1;
  end if;
  if exists (select 1 from public.pending_taps where user_id = uid and card = left(coalesce(trim(p_card),''),120) and tapped_at > now() - interval '20 seconds') then
    return jsonb_build_object('ok', true, 'duplicate', true, 'subs', '[]'::jsonb);
  end if;
  insert into public.pending_taps (user_id, card, merchant, account_id)
  values (uid, left(coalesce(trim(p_card),''),120), left(coalesce(trim(p_merchant),''),120), acc)
  returning id into pid;
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]'::jsonb)
    into subs from public.push_subscriptions s where s.user_id = uid;
  return jsonb_build_object('ok', true, 'id', pid, 'subs', subs);
end $$;
revoke all on function public.record_pending_tap(text,text,text) from public;
grant execute on function public.record_pending_tap(text,text,text) to anon;
