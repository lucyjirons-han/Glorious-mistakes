import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { syncSubscriptionById } from '@/lib/plus-server';
import { getStripe } from '@/lib/stripe-server';

/**
 * Stripe's webhook for Plus (Stripe → Developers → Webhooks, pointing at /api/plus/webhook).
 * Every subscription change is looked up again in Stripe and recorded, so events that arrive
 * late or twice do no harm. Answering with an error makes Stripe try again later.
 */

const SUBSCRIPTION_EVENTS = new Set([
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'customer.subscription.paused',
  'customer.subscription.resumed',
]);

export async function POST(request: Request) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get('stripe-signature');
  if (!stripe || !secret) {
    console.error('[plus] webhook called but Stripe isn’t configured');
    return NextResponse.json({ error: 'Not configured' }, { status: 503 });
  }
  if (!signature) return NextResponse.json({ error: 'Missing signature' }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return NextResponse.json({ error: 'Bad signature' }, { status: 400 });
  }

  try {
    if (SUBSCRIPTION_EVENTS.has(event.type)) {
      const sub = event.data.object as Stripe.Subscription;
      await syncSubscriptionById(sub.id);
    } else if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.mode === 'subscription' && session.subscription) {
        await syncSubscriptionById(typeof session.subscription === 'string' ? session.subscription : session.subscription.id);
      }
    }
  } catch (error) {
    // Ids and codes only, never customer details.
    console.error('[plus] webhook', event.type, event.id, 'failed:', (error as Error).message);
    return NextResponse.json({ error: 'Couldn’t record it' }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
