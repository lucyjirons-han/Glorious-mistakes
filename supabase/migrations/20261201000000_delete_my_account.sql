-- Lets a logged-in person delete their own account and everything in it, from Settings.
--
-- Deleting the auth.users row cascades to every table tied to the account (mistakes,
-- reactions, reports, profiles, public_profiles, profile_reports, quiz_results, admins,
-- account_transfers), and the mistakes_clean_up trigger tidies other people's reactions and
-- reports on their entries. Newsletter sign-ups are stored by email, so they're removed here
-- by the account's address. Uploaded avatar files can't be deleted from SQL, so the site
-- removes them through the storage API before calling this.
--
-- It only ever deletes the caller's own account, and refuses the last remaining admin so the
-- site is never left without one.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  account_email text := auth.jwt() ->> 'email';
begin
  if me is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'Log in to delete your account' using errcode = '42501';
  end if;

  if exists (select 1 from public.admins where user_id = me)
     and not exists (select 1 from public.admins where user_id <> me) then
    raise exception 'You''re the only admin, so make someone else an admin first'
      using errcode = 'P0001';
  end if;

  if coalesce(account_email, '') <> '' then
    delete from public.newsletter_signups where lower(email) = lower(account_email);
  end if;

  delete from auth.users where id = me;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
