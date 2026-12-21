-- Plans (Free and Plus) and the limits on Plus rehearsals.
--
-- Plus isn't sold yet: admins give it out by hand from the admin page's People tab
-- (admin_set_plan). When Stripe arrives, its webhook will write the same table, with source
-- 'stripe' and the Stripe ids filled in. Nobody can write the table through the API; people can
-- only read their own row.
create table public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'plus' check (plan in ('plus')),
  source text not null default 'manual' check (source in ('manual', 'stripe')),
  -- When Plus ends. Null means it doesn't (manual grants), until it's taken away.
  ends_at timestamptz,
  stripe_customer_id text check (char_length(stripe_customer_id) <= 255),
  stripe_subscription_id text check (char_length(stripe_subscription_id) <= 255),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;
revoke all on public.subscriptions from anon, authenticated;
grant select on public.subscriptions to authenticated;

create policy "People can read their own subscription" on public.subscriptions
  for select to authenticated using (user_id = (select auth.uid()));

create policy "Admins can read subscriptions" on public.subscriptions
  for select to authenticated using ((select public.is_admin()));

-- One row per rehearsal started, for the monthly count. The conversation itself is never stored.
create table public.rehearsals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  started_at timestamptz not null default now(),
  replies integer not null default 0,
  feedback_given boolean not null default false
);

create index rehearsals_user_started_idx on public.rehearsals (user_id, started_at);

alter table public.rehearsals enable row level security;
revoke all on public.rehearsals from anon, authenticated;

-- The Plus limits sit with the other AI limits. Keep them in step with PLUS in src/lib/plans.ts.
alter table public.ai_limits
  add column rehearsals_monthly integer not null default 20 check (rehearsals_monthly >= 0),
  add column replies_per_rehearsal integer not null default 20 check (replies_per_rehearsal >= 0),
  add column rehearsal_site_daily integer not null default 400 check (rehearsal_site_daily >= 0);

-- 'plus' or 'free' for someone. Plus counts while ends_at is empty or still ahead.
create function public.plan_for(person uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when exists (
    select 1 from public.subscriptions s
    where s.user_id = person and (s.ends_at is null or s.ends_at > now())
  ) then 'plus' else 'free' end;
$$;

revoke execute on function public.plan_for(uuid) from public, anon, authenticated;

-- The start of this month in Sydney, when monthly rehearsals top up.
create function public.rehearsal_month_start() returns timestamptz
language sql stable set search_path = '' as $$
  select date_trunc('month', now() at time zone 'Australia/Sydney') at time zone 'Australia/Sydney';
$$;

-- The caller's plan and how many rehearsals they have left this month, for the page.
create function public.my_rehearsal_status() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  limits public.ai_limits;
  used integer;
begin
  if me is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    return jsonb_build_object('plan', 'free');
  end if;
  select * into strict limits from public.ai_limits;
  select count(*) into used from public.rehearsals
    where user_id = me and started_at >= public.rehearsal_month_start();
  return jsonb_build_object(
    'plan', public.plan_for(me),
    'used', used,
    'monthly', limits.rehearsals_monthly,
    'replies', limits.replies_per_rehearsal
  );
end;
$$;

-- Starts a rehearsal, using up one of the month's. Returns { status: 'ok', id } or
-- { status: 'free' | 'month' }.
create function public.start_rehearsal() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  limits public.ai_limits;
  used integer;
  new_id uuid;
begin
  if me is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
     or public.plan_for(me) <> 'plus' then
    return jsonb_build_object('status', 'free');
  end if;
  select * into strict limits from public.ai_limits;

  -- One at a time per person, so two tabs can't both take the last rehearsal.
  perform pg_advisory_xact_lock(hashtext('rehearsal:' || me));
  select count(*) into used from public.rehearsals
    where user_id = me and started_at >= public.rehearsal_month_start();
  if used >= limits.rehearsals_monthly then
    return jsonb_build_object('status', 'month');
  end if;

  -- Only this month's count matters, so older rows are tidied away.
  delete from public.rehearsals where user_id = me and started_at < public.rehearsal_month_start();
  insert into public.rehearsals (user_id) values (me) returning id into new_id;
  return jsonb_build_object('status', 'ok', 'id', new_id);
end;
$$;

-- Counts one AI reply in a rehearsal ('reply') or its closing feedback ('feedback'). Returns
-- 'ok', or why not: 'free' (not on Plus), 'missing' (not their rehearsal), 'done' (reply limit
-- reached, or feedback already given) or 'site' (the site's daily total).
create function public.use_rehearsal_reply(rehearsal uuid, kind text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  today date := (now() at time zone 'Australia/Sydney')::date;
  limits public.ai_limits;
  r public.rehearsals;
  site_used integer;
begin
  if kind not in ('reply', 'feedback') then
    raise exception 'Unknown kind: %', kind using errcode = '22023';
  end if;
  if me is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
     or public.plan_for(me) <> 'plus' then
    return 'free';
  end if;
  select * into strict limits from public.ai_limits;

  select * into r from public.rehearsals where id = rehearsal and user_id = me for update;
  if not found then
    return 'missing';
  end if;
  if (kind = 'reply' and r.replies >= limits.replies_per_rehearsal)
     or (kind = 'feedback' and r.feedback_given) then
    return 'done';
  end if;

  insert into public.ai_usage (day, visitor) values (today, 'rehearsal-site') on conflict do nothing;
  select requests into site_used from public.ai_usage
    where day = today and visitor = 'rehearsal-site' for update;
  if site_used >= limits.rehearsal_site_daily then
    return 'site';
  end if;
  update public.ai_usage set requests = requests + 1 where day = today and visitor = 'rehearsal-site';

  if kind = 'reply' then
    update public.rehearsals set replies = replies + 1 where id = rehearsal;
  else
    update public.rehearsals set feedback_given = true where id = rehearsal;
  end if;
  return 'ok';
end;
$$;

revoke execute on function public.rehearsal_month_start() from public, anon, authenticated;
revoke execute on function public.my_rehearsal_status() from public, anon;
revoke execute on function public.start_rehearsal() from public, anon;
revoke execute on function public.use_rehearsal_reply(uuid, text) from public, anon;
grant execute on function public.my_rehearsal_status() to authenticated;
grant execute on function public.start_rehearsal() to authenticated;
grant execute on function public.use_rehearsal_reply(uuid, text) to authenticated;

-- The People tab gains a Plan column. The return type changes, so the function is replaced.
drop function public.admin_people();

create function public.admin_people()
returns table (
  id uuid,
  first_name text,
  last_name text,
  email text,
  role text,
  plan text,
  entries bigint,
  created_at timestamptz,
  last_sign_in_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select
    u.id,
    coalesce(p.first_name, ''),
    coalesce(p.last_name, ''),
    u.email::text,
    case when a.user_id is null then 'member' else 'admin' end,
    public.plan_for(u.id),
    (select count(*) from public.mistakes m where m.user_id = u.id),
    u.created_at,
    u.last_sign_in_at
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join public.admins a on a.user_id = u.id
  where not u.is_anonymous and (select public.is_admin())
  order by u.created_at desc;
$$;

-- Gives someone Plus ('plus') or takes it away ('free'), by hand. Once Stripe is connected,
-- taking away a paid subscription here won't cancel it in Stripe.
create function public.admin_set_plan(target uuid, value text) returns void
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
      on conflict (user_id) do update set ends_at = null, updated_at = now();
  else
    delete from public.subscriptions where user_id = target;
  end if;
end;
$$;

revoke execute on function public.admin_people() from public, anon;
revoke execute on function public.admin_set_plan(uuid, text) from public, anon;
grant execute on function public.admin_people() to authenticated;
grant execute on function public.admin_set_plan(uuid, text) to authenticated;
