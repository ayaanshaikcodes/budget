-- Lets the Shortcut's test run (no payment data) confirm the key works, without creating a transaction.
create or replace function public.check_shortcut_token(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid; acc_count int;
begin
  if p_token is null or length(p_token) < 24 then return jsonb_build_object('valid', false); end if;
  select user_id into uid from public.api_tokens where token_hash = encode(extensions.digest(p_token,'sha256'),'hex');
  if uid is null then return jsonb_build_object('valid', false); end if;
  update public.api_tokens set last_used_at = now() where token_hash = encode(extensions.digest(p_token,'sha256'),'hex');
  select count(*) into acc_count from public.accounts where user_id = uid and not archived;
  return jsonb_build_object('valid', true, 'accounts', acc_count);
end $$;
revoke all on function public.check_shortcut_token(text) from public;
grant execute on function public.check_shortcut_token(text) to anon;
