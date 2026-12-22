-- Paid Plus through Stripe.
--
-- The site's Stripe webhook (src/app/api/plus/webhook/route.ts) keeps public.subscriptions in
-- step with Stripe through stripe_set_subscription(), which only the server's service role can
-- call. A Stripe row stays after Plus ends (ends_at in the past), so the Stripe customer is
-- reused if they subscribe again.

-- Records what Stripe says about someone's subscription. ends_at is null while it renews, the
-- end of the paid period once it's been cancelled, and when it ended once it's over.
create function public.stripe_set_subscription(
  person uuid,
  customer text,
  subscription text,
  ends timestamptz
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from auth.users u where u.id = person and not u.is_anonymous) then
    raise exception 'Only people who have logged in can subscribe' using errcode = 'P0002';
  end if;
  insert into public.subscriptions as s
    (user_id, source, ends_at, stripe_customer_id, stripe_subscription_id, updated_at)
  values (person, 'stripe', ends, customer, subscription, now())
  on conflict (user_id) do update set
    source = 'stripe',
    ends_at = excluded.ends_at,
    stripe_customer_id = excluded.stripe_customer_id,
    stripe_subscription_id = excluded.stripe_subscription_id,
    updated_at = now()
  -- An admin's free Plus (no end date) isn't cut short by an old subscription ending.
  where not (s.source = 'manual' and s.ends_at is null and excluded.ends_at is not null);
end;
$$;

revoke execute on function public.stripe_set_subscription(uuid, text, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.stripe_set_subscription(uuid, text, text, timestamptz) to service_role;

-- The page also needs to know when Plus ends and whether it's paid through Stripe (to show
-- "Manage or cancel").
create or replace function public.my_rehearsal_status() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  limits public.ai_limits;
  used integer;
  sub public.subscriptions;
begin
  if me is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    return jsonb_build_object('plan', 'free');
  end if;
  select * into strict limits from public.ai_limits;
  select * into sub from public.subscriptions where user_id = me;
  select count(*) into used from public.rehearsals
    where user_id = me and started_at >= public.rehearsal_month_start();
  return jsonb_build_object(
    'plan', public.plan_for(me),
    'used', used,
    'monthly', limits.rehearsals_monthly,
    'replies', limits.replies_per_rehearsal,
    'source', sub.source,
    'endsAt', sub.ends_at,
    'billing', sub.stripe_customer_id is not null
  );
end;
$$;

-- Taking Plus away by hand from someone who pays through Stripe would leave Stripe charging
-- them, so it's refused: they (or you, in Stripe) cancel the subscription instead.
create or replace function public.admin_set_plan(target uuid, value text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can change plans' using errcode = '42501';
  end if;
  if value not in ('free', 'plus') then
    raise exception 'Unknown plan: %', value using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users u where u.id = target and not u.is_anonymous) then
    raise exception 'Only people who have logged in can have a plan' using errcode = 'P0002';
  end if;

  if value = 'plus' then
    insert into public.subscriptions (user_id, source, ends_at) values (target, 'manual', null)
      on conflict (user_id) do update set source = 'manual', ends_at = null, updated_at = now();
  elsif exists (
    select 1 from public.subscriptions
    where user_id = target and source = 'stripe' and (ends_at is null or ends_at > now())
  ) then
    raise exception 'They pay for Plus through Stripe. Cancel their subscription in Stripe instead.'
      using errcode = 'P0001';
  else
    -- Keeps the Stripe customer id (if any) for next time, but ends Plus now.
    update public.subscriptions set ends_at = now(), updated_at = now()
      where user_id = target and (ends_at is null or ends_at > now());
  end if;
end;
$$;

-- Deleting an account with a subscription that's still renewing would leave Stripe charging
-- them, so they cancel first (Plus then runs to the end of the period, and they can delete).
create or replace function public.delete_my_account() returns void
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

  if exists (
    select 1 from public.subscriptions
    where user_id = me and source = 'stripe' and ends_at is null
  ) then
    raise exception 'Cancel your Plus subscription first' using errcode = 'P0003';
  end if;

  if coalesce(account_email, '') <> '' then
    delete from public.newsletter_signups where lower(email) = lower(account_email);
  end if;

  delete from auth.users where id = me;
end;
$$;
