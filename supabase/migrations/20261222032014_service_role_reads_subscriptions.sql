-- The site's server (src/lib/plus-server.ts) reads someone's subscription before checkout and
-- the billing portal. It still writes only through stripe_set_subscription().
grant select on public.subscriptions to service_role;
