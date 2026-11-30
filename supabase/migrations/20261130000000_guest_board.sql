-- Guest entry (30 Nov 2026): the global board no longer needs Google. A player can join it as a guest, which is a
-- Supabase anonymous sign-in (auth.users.is_anonymous, JWT claim is_anonymous) plus the display name they type.
-- Anonymous users are role "authenticated", so the existing grants, RLS, submit-score, my_rank and my_best work as-is.
-- Friends stay for Google accounts only: add_friend refuses an anonymous caller, and treats a code that belongs to
-- an anonymous user as unknown. A guest who links Google later (linkIdentity) keeps the same user id and can then add
-- friends. Needs in the dashboard: Authentication > Sign In / Providers > "Allow anonymous sign-ins" (and "Allow manual
-- linking" for the upgrade to Google).
create or replace function public.add_friend(code text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  c text := lower(btrim(coalesce($1, '')));
  other uuid;
  other_name text;
begin
  if me is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'google_required' using errcode = '28000', hint = 'Sign in with Google to add friends.';
  end if;
  if c !~ '^[a-hjkmnp-z2-9]{8}$' then
    raise exception 'bad_code' using errcode = '22023', hint = 'A friend code is 8 letters and digits.';
  end if;

  select p.user_id, p.display_name into other, other_name
  from public.profiles p
  where p.friend_code = c
    and not exists (select 1 from auth.users u where u.id = p.user_id and u.is_anonymous);

  if other is null then
    return null;
  end if;
  if other = me then
    raise exception 'own_code' using errcode = '22023', hint = 'That is your own friend link.';
  end if;

  -- Already friends: nothing to do (and no cap check, so re-opening a link never fails).
  if exists (select 1 from public.friendships f where f.user_id = me and f.friend_id = other) then
    insert into public.friendships (user_id, friend_id) values (other, me) on conflict do nothing;
    return other_name;
  end if;

  if (select count(*) from public.friendships f where f.user_id = me) >= 500
     or (select count(*) from public.friendships f where f.user_id = other) >= 500 then
    raise exception 'friend_limit' using errcode = '54000', hint = 'A friends board holds up to 500 people.';
  end if;

  insert into public.friendships (user_id, friend_id)
  values (me, other), (other, me)
  on conflict do nothing;

  return other_name;
end;
$$;

revoke all on function public.add_friend(text) from public, anon, service_role;
grant execute on function public.add_friend(text) to authenticated;
