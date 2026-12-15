import { createClient } from '@supabase/supabase-js';
import Stripe from 'stripe';

/**
 * Server-only code for selling the poster pack. Never import this from a client component: it
 * reads secret keys.
 *
 * - STRIPE_SECRET_KEY: Stripe → Developers → API keys (sk_test_… while testing, sk_live_… live).
 * - STRIPE_POSTER_PRICE_ID: the pack's $4 price (price_…). Test and live prices differ.
 * - SUPABASE_SERVICE_ROLE_KEY: only used here, to make a short-lived link to the PDF in the
 *   private `poster-pack` bucket after Stripe says the order is paid.
 *
 * Stripe keeps the buyer's email and the payment, so the site stores nothing about purchases:
 * the Checkout Session id in the thank-you link is the buyer's proof of payment.
 */

const PRODUCT_TAG = 'poster-pack';
const BUCKET = 'poster-pack';
/** The PDF's name in the bucket. */
const FILE = 'Glorious Mistakes poster pack.pdf';
const DOWNLOAD_NAME = 'Glorious Mistakes poster pack.pdf';
/** How long the link to the PDF works for, in seconds. The download starts straight away. */
const LINK_SECONDS = 60;

let stripe: Stripe | null = null;

function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  stripe ??= new Stripe(key);
  return stripe;
}

/**
 * True while the site uses a Stripe sandbox key, so the poster page can say payments aren't
 * real yet. Swapping in the sk_live_ key and redeploying makes the note disappear.
 */
export function stripeTestMode(): boolean {
  return process.env.STRIPE_SECRET_KEY?.startsWith('sk_test_') ?? false;
}

/** True when checkout can work: the Stripe key and the price are both set. */
export function checkoutConfigured(): boolean {
  return !!process.env.STRIPE_SECRET_KEY && !!process.env.STRIPE_POSTER_PRICE_ID;
}

/** Starts a Stripe Checkout for one poster pack and returns the page to send the buyer to. */
export async function createPosterCheckout(origin: string): Promise<string> {
  const client = getStripe();
  const price = process.env.STRIPE_POSTER_PRICE_ID;
  if (!client || !price) throw new Error('Stripe is not configured');

  const session = await client.checkout.sessions.create({
    mode: 'payment',
    line_items: [{ price, quantity: 1 }],
    metadata: { product: PRODUCT_TAG },
    success_url: `${origin}/posters/thanks?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/posters`,
  });
  if (!session.url) throw new Error('Stripe returned no checkout link');
  return session.url;
}

/** Checkout Session ids look like cs_test_a1B2… or cs_live_a1B2…. */
const SESSION_ID = /^cs_(test|live)_[A-Za-z0-9]{10,250}$/;

/**
 * Whether this Checkout Session is a paid poster pack order. Only this server can create
 * sessions (it needs the secret key), so the metadata tag can be trusted.
 */
export async function isPaidPosterOrder(sessionId: string | undefined): Promise<boolean> {
  const client = getStripe();
  if (!client || !sessionId || !SESSION_ID.test(sessionId)) return false;
  try {
    const session = await client.checkout.sessions.retrieve(sessionId);
    return session.metadata?.product === PRODUCT_TAG && session.payment_status === 'paid';
  } catch (error) {
    // An unknown or mistyped id. Log the kind of error only, never the buyer's details.
    console.error('[posters] could not check a checkout session:', (error as Error).name);
    return false;
  }
}

/** A link to the PDF that works for a minute, or null if storage isn't set up. */
export async function posterDownloadLink(): Promise<string | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(FILE, LINK_SECONDS, { download: DOWNLOAD_NAME });
  if (error) {
    console.error('[posters] could not make a download link:', error.message);
    return null;
  }
  return data.signedUrl;
}
