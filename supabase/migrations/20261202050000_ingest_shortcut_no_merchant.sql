-- 2026-12-02: when the Shortcut sends no merchant (common for transit taps), use the card name as the
-- description and put Octopus/transit taps under Transport. Only `amount` is required.
-- (Full function body as applied to the database.)
create or replace function public.ingest_shortcut(p_token text, p_amount numeric, p_merchant text, p_card text, p_type text default 'expense')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid; acc uuid; acc_name text; cat uuid; tx uuid; tz text;
  m text := left(coalesce(trim(p_merchant),''), 120); c text := lower(coalesce(trim(p_card),''));
  no_merchant boolean;
begin
  if p_token is null or length(p_token) < 24 then raise exception 'invalid token'; end if;
  select user_id into uid from public.api_tokens where token_hash = encode(extensions.digest(p_token,'sha256'),'hex');
  if uid is null then raise exception 'invalid token'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 100000000 then raise exception 'invalid amount'; end if;
  if p_type not in ('expense','income') then p_type := 'expense'; end if;
  update public.api_tokens set last_used_at = now() where token_hash = encode(extensions.digest(p_token,'sha256'),'hex');
  select coalesce(timezone, 'Asia/Hong_Kong') into tz from public.profiles where id = uid;
  select a.id, a.name into acc, acc_name from public.accounts a
   where a.user_id = uid and not a.archived and c <> '' and (
     lower(a.name) = c or position(lower(a.name) in c) > 0 or position(c in lower(a.name)) > 0
     or exists (select 1 from unnest(a.aliases) al where position(lower(al) in c) > 0))
   order by (lower(a.name) = c) desc, length(a.name) desc limit 1;
  if acc is null then
    select id, name into acc, acc_name from public.accounts where user_id = uid and not archived order by sort limit 1;
  end if;
  if acc is null then raise exception 'no accounts'; end if;
  no_merchant := (m = '');
  if no_merchant then m := coalesce(nullif(trim(p_card),''), acc_name, ''); end if;
  if not no_merchant then
    select category_id into cat from public.transactions
     where user_id = uid and type = p_type and category_id is not null and lower(description) = lower(m)
     order by date desc, created_at desc limit 1;
  end if;
  if cat is null then
    select id into cat from public.categories where user_id = uid and type = p_type and name = case
      when lower(m || ' ' || c) ~ '(mtr|kmb|citybus|bus|ferry|minibus|taxi|metro|subway|tube|tfl|rail|train|transit|uber|lyft|grab|octopus|八達通|港鐵|巴士)' then 'Transport'
      else 'Other' end limit 1;
  end if;
  insert into public.transactions (user_id, type, amount, description, date, category_id, account_id, source, tags)
  values (uid, p_type, round(p_amount,2), m, (now() at time zone tz)::date, cat, acc, 'shortcut', '{auto}')
  returning id into tx;
  return jsonb_build_object('ok', true, 'id', tx);
end $$;
revoke all on function public.ingest_shortcut(text,numeric,text,text,text) from public;
grant execute on function public.ingest_shortcut(text,numeric,text,text,text) to anon, authenticated;
