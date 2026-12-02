-- check_shortcut_token also returns the key owner's push subscriptions, so a tap that arrives
-- without an amount (e.g. Octopus transit) can prompt the user to fill it in.
create or replace function public.check_shortcut_token(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid; acc_count int; subs jsonb;
begin
  if p_token is null or length(p_token) < 24 then return jsonb_build_object('valid', false); end if;
  select user_id into uid from public.api_tokens where token_hash = encode(extensions.digest(p_token,'sha256'),'hex');
  if uid is null then return jsonb_build_object('valid', false); end if;
  update public.api_tokens set last_used_at = now() where token_hash = encode(extensions.digest(p_token,'sha256'),'hex');
  select count(*) into acc_count from public.accounts where user_id = uid and not archived;
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]'::jsonb)
    into subs from public.push_subscriptions s where s.user_id = uid;
  return jsonb_build_object('valid', true, 'accounts', acc_count, 'subs', subs);
end $$;
revoke all on function public.check_shortcut_token(text) from public;
grant execute on function public.check_shortcut_token(text) to anon;
