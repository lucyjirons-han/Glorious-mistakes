import Stripe from 'stripe';

/**
 * Server-only: the Stripe client shared by the poster shop (./posters-server.ts) and Plus
 * (./plus-server.ts). STRIPE_SECRET_KEY comes from Stripe → Developers → API keys (sk_test_…
 * while testing, sk_live_… live). Never import this from a client component.
 */

let stripe: Stripe | null = null;

export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  stripe ??= new Stripe(key);
  return stripe;
}

/**
 * True while the site uses a Stripe sandbox key, so pages can say payments aren't real yet.
 * Swapping in the sk_live_ key and redeploying makes the notes disappear.
 */
export function stripeTestMode(): boolean {
  return process.env.STRIPE_SECRET_KEY?.startsWith('sk_test_') ?? false;
}
