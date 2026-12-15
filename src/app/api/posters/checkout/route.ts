import { NextResponse } from 'next/server';
import { fromThisSite } from '@/lib/gemini';
import { checkoutConfigured, createPosterCheckout } from '@/lib/posters-server';

/** "Buy the pack": opens a Stripe Checkout and answers with the page to send the buyer to. */
export async function POST(request: Request) {
  if (!fromThisSite(request)) {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 403 });
  }
  if (!checkoutConfigured()) {
    console.error('[posters] Stripe is not configured, so checkout is unavailable');
    return NextResponse.json({ error: 'Checkout isn’t available right now. Please try again later.' }, { status: 503 });
  }

  try {
    const url = await createPosterCheckout(new URL(request.url).origin);
    return NextResponse.json({ url });
  } catch (error) {
    console.error('[posters] could not start checkout:', (error as Error).message);
    return NextResponse.json({ error: 'Checkout couldn’t open. Please try again.' }, { status: 502 });
  }
}
