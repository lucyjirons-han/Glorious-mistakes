-- Daily limits on the AI features (the lesson finder and "Test your style"), to keep Gemini costs
-- down. Guests get fewer requests than people logged in with Google, and the whole site has a
-- daily total on top. Days start at midnight in Sydney.
--
-- Change the limits in the dashboard (Table Editor, ai_limits) or with SQL:
--   update public.ai_limits set guest_daily = 10, account_daily = 40, site_daily = 300;
create table public.ai_limits (
  id boolean primary key default true check (id),
  guest_daily integer not null default 10 check (guest_daily >= 0),
  account_daily integer not null default 40 check (account_daily >= 0),
  site_daily integer not null default 300 check (site_daily >= 0)
);

insert into public.ai_limits default values;

-- Today's counts: one row per visitor, plus one for the whole site ('site'). Guests are counted
-- under a scrambled form of their IP address that changes daily (made in src/lib/ai-allowance.ts),
-- and logged-in people under their user id. Earlier days are deleted when a new day starts.
create table public.ai_usage (
  day date not null,
  visitor text not null check (char_length(visitor) <= 100),
  user_id uuid references auth.users (id) on delete cascade,
  requests integer not null default 0,
  primary key (day, visitor)
);

create index ai_usage_user_id_idx on public.ai_usage (user_id);

-- Nobody can read or change either table through the API. The only way in is the function below.
alter table public.ai_limits enable row level security;
alter table public.ai_usage enable row level security;
revoke all on public.ai_limits, public.ai_usage from anon, authenticated;

-- Counts one AI request and says whether it can go ahead: 'ok', or which limit was reached
-- ('guest', 'account' or 'site'). Who's asking comes from the login token, so a guest can't claim
-- to be logged in. Anonymous sessions count as guests.
create function public.use_ai_allowance(guest_key text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Australia/Sydney')::date;
  account uuid := case
    when coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then null
    else auth.uid()
  end;
  who text;
  limits public.ai_limits;
  used integer;
begin
  if account is null and coalesce(char_length(guest_key), 0) not between 16 and 90 then
    raise exception 'Invalid guest key' using errcode = '22023';
  end if;
  who := case when account is null then 'guest:' || guest_key else 'user:' || account end;

  select * into strict limits from public.ai_limits;

  insert into public.ai_usage (day, visitor) values (today, 'site') on conflict do nothing;
  if found then
    delete from public.ai_usage where day < today;
  end if;

  -- Locks the day's total, so requests arriving together are counted one at a time.
  select requests into used from public.ai_usage where day = today and visitor = 'site' for update;
  if used >= limits.site_daily then
    return 'site';
  end if;

  select requests into used from public.ai_usage where day = today and visitor = who;
  if coalesce(used, 0) >= (case when account is null then limits.guest_daily else limits.account_daily end) then
    return case when account is null then 'guest' else 'account' end;
  end if;

  insert into public.ai_usage (day, visitor, user_id, requests) values (today, who, account, 1)
    on conflict (day, visitor) do update set requests = public.ai_usage.requests + 1;
  update public.ai_usage set requests = requests + 1 where day = today and visitor = 'site';
  return 'ok';
end;
$$;

revoke execute on function public.use_ai_allowance(text) from public;
grant execute on function public.use_ai_allowance(text) to anon, authenticated;
