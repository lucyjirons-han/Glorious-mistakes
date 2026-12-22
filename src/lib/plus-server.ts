import { createClient } from '@supabase/supabase-js';
import type Stripe from 'stripe';
import { getStripe } from './stripe-server';

/**
 * Server-only code for paying for Plus through Stripe. Never import this from a client component:
 * it reads secret keys.
 *
 * - STRIPE_PLUS_MONTHLY_PRICE_ID / STRIPE_PLUS_YEARLY_PRICE_ID: the Plus product's two recurring
 *   prices (price_…). Test and live prices differ.
 * - STRIPE_WEBHOOK_SECRET: the signing secret (whsec_…) of the webhook pointing at
 *   /api/plus/webhook.
 * - SUPABASE_SERVICE_ROLE_KEY: to record subscriptions through `stripe_set_subscription()`,
 *   which nobody else can call.
 *
 * Stripe holds the card, invoices and the subscription itself. The site keeps only the Stripe
 * customer and subscription ids and when Plus ends (public.subscriptions).
 */

export type PlusInterval = 'month' | 'year';

/** Tags our Checkout Sessions and subscriptions, so the webhook ignores anything else. */
const PRODUCT_TAG = 'plus';

function priceFor(interval: PlusInterval): string | undefined {
  return interval === 'year' ? process.env.STRIPE_PLUS_YEARLY_PRICE_ID : process.env.STRIPE_PLUS_MONTHLY_PRICE_ID;
}

/** True when people can pay for Plus: Stripe, both prices, the webhook and the service key are set. */
export function plusCheckoutConfigured(): boolean {
  return (
    !!process.env.STRIPE_SECRET_KEY &&
    !!process.env.STRIPE_PLUS_MONTHLY_PRICE_ID &&
    !!process.env.STRIPE_PLUS_YEARLY_PRICE_ID &&
    !!process.env.STRIPE_WEBHOOK_SECRET &&
    !!process.env.SUPABASE_SERVICE_ROLE_KEY &&
    !!process.env.NEXT_PUBLIC_SUPABASE_URL
  );
}

function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Supabase service key is not configured');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export interface Account {
  id: string;
  email: string | undefined;
}

/**
 * The logged-in Google account behind a request's `Authorization: Bearer` token (sent by
 * accountHeaders() in the browser). Null for guests, anonymous sessions and bad tokens.
 */
export async function accountFromRequest(request: Request): Promise<Account | null> {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !url || !key) return null;
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user || data.user.is_anonymous) return null;
  return { id: data.user.id, email: data.user.email };
}

interface SubscriptionRow {
  source: 'manual' | 'stripe';
  ends_at: string | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
}

async function subscriptionRow(userId: string): Promise<SubscriptionRow | null> {
  const { data, error } = await serviceClient()
    .from('subscriptions')
    .select('source, ends_at, stripe_customer_id, stripe_subscription_id')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(`Couldn’t read the subscription: ${error.code}`);
  return data as SubscriptionRow | null;
}

function isCurrent(row: SubscriptionRow | null): boolean {
  return !!row && (!row.ends_at || new Date(row.ends_at).getTime() > Date.now());
}

export type CheckoutResult = { url: string } | { error: 'already-plus' };

/** Starts a Stripe Checkout for a Plus subscription and returns the page to send them to. */
export async function createPlusCheckout(account: Account, interval: PlusInterval, origin: string): Promise<CheckoutResult> {
  const stripe = getStripe();
  const price = priceFor(interval);
  if (!stripe || !price) throw new Error('Stripe is not configured');

  const row = await subscriptionRow(account.id);
  if (isCurrent(row)) return { error: 'already-plus' };

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    line_items: [{ price, quantity: 1 }],
    // Coming back for another go reuses their Stripe customer, so invoices stay together.
    ...(row?.stripe_customer_id
      ? { customer: row.stripe_customer_id }
      : account.email
        ? { customer_email: account.email }
        : {}),
    client_reference_id: account.id,
    metadata: { product: PRODUCT_TAG, user_id: account.id },
    subscription_data: { metadata: { product: PRODUCT_TAG, user_id: account.id } },
    custom_text: {
      submit: {
        message: `Plus renews automatically until you cancel in Settings. By subscribing, you agree to our [terms](${origin}/terms).`,
      },
    },
    success_url: `${origin}/plus/welcome?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/pricing`,
  });
  if (!session.url) throw new Error('Stripe returned no checkout link');
  return { url: session.url };
}

/** When Plus ends for this subscription: null while it renews. */
function endsAt(sub: Stripe.Subscription): Date | null {
  const now = new Date();
  const periodEnd = sub.items.data[0]?.current_period_end;
  switch (sub.status) {
    case 'canceled':
    case 'incomplete_expired':
    case 'unpaid':
      return sub.ended_at ? new Date(sub.ended_at * 1000) : now;
    case 'incomplete':
    case 'paused':
      // Not paid for (yet), or paused: no Plus until it's active.
      return now;
    default:
      // active, trialing and past_due (Stripe is retrying the card) keep Plus.
      if (sub.cancel_at) return new Date(sub.cancel_at * 1000);
      if (sub.cancel_at_period_end && periodEnd) return new Date(periodEnd * 1000);
      return null;
  }
}

/**
 * Records a Stripe subscription's current state for its person. Always pass a freshly retrieved
 * subscription, so events that arrive out of order can't undo a newer change.
 */
export async function syncSubscription(sub: Stripe.Subscription): Promise<void> {
  if (sub.metadata?.product !== PRODUCT_TAG) return;
  const userId = sub.metadata.user_id;
  if (!userId) {
    console.error('[plus] a subscription has no user id:', sub.id);
    return;
  }
  const customer = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
  const ends = endsAt(sub);

  // A second, older subscription ending mustn't take Plus away from one that's still running.
  const row = await subscriptionRow(userId);
  if (row?.stripe_subscription_id && row.stripe_subscription_id !== sub.id && isCurrent(row) && ends && ends <= new Date()) {
    return;
  }

  const { error } = await serviceClient().rpc('stripe_set_subscription', {
    person: userId,
    customer,
    subscription: sub.id,
    ends: ends ? ends.toISOString() : null,
  });
  if (error) throw new Error(`Couldn’t record the subscription: ${error.code} ${error.message}`);
}

/** Looks up a subscription in Stripe and records it. */
export async function syncSubscriptionById(id: string): Promise<void> {
  const stripe = getStripe();
  if (!stripe) throw new Error('Stripe is not configured');
  await syncSubscription(await stripe.subscriptions.retrieve(id));
}

/** Checkout Session ids look like cs_test_a1B2… or cs_live_a1B2…. */
const SESSION_ID = /^cs_(test|live)_[A-Za-z0-9]{10,250}$/;

/**
 * After checkout: records the new subscription straight away (in case the webhook is a moment
 * behind) and says whether it's for this person and active.
 */
export async function confirmPlusCheckout(sessionId: string | undefined): Promise<boolean> {
  const stripe = getStripe();
  if (!stripe || !sessionId || !SESSION_ID.test(sessionId)) return false;
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.metadata?.product !== PRODUCT_TAG || session.mode !== 'subscription' || !session.subscription) {
      return false;
    }
    const subId = typeof session.subscription === 'string' ? session.subscription : session.subscription.id;
    const sub = await stripe.subscriptions.retrieve(subId);
    await syncSubscription(sub);
    return ['active', 'trialing'].includes(sub.status);
  } catch (error) {
    // Log the kind of error only, never the customer's details.
    console.error('[plus] could not confirm a checkout:', (error as Error).name, (error as Error).message);
    return false;
  }
}

/**
 * A Stripe Customer Portal page where they can cancel, switch between monthly and yearly,
 * change their card and see invoices. Null when they've never paid through Stripe.
 */
export async function createPortalSession(account: Account, origin: string): Promise<string | null> {
  const stripe = getStripe();
  if (!stripe) throw new Error('Stripe is not configured');
  const row = await subscriptionRow(account.id);
  if (!row?.stripe_customer_id) return null;
  const session = await stripe.billingPortal.sessions.create({
    customer: row.stripe_customer_id,
    return_url: `${origin}/settings#plan`,
  });
  return session.url;
}
