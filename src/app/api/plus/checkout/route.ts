import { NextResponse } from 'next/server';
import { fromThisSite } from '@/lib/gemini';
import { accountFromRequest, createPlusCheckout, plusCheckoutConfigured } from '@/lib/plus-server';

/** "Get Plus": opens a Stripe Checkout for a subscription and answers with the page to send them to. */
export async function POST(request: Request) {
  if (!fromThisSite(request)) return NextResponse.json({ error: 'Invalid request.' }, { status: 403 });
  if (!plusCheckoutConfigured()) {
    console.error('[plus] Stripe isn’t fully configured, so checkout is unavailable');
    return NextResponse.json({ error: 'Plus isn’t available to buy just yet. Please try again later.' }, { status: 503 });
  }

  const account = await accountFromRequest(request);
  if (!account) return NextResponse.json({ error: 'Log in with Google first.', login: true }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { interval?: unknown } | null;
  const interval = body?.interval === 'year' ? 'year' : 'month';

  try {
    const result = await createPlusCheckout(account, interval, new URL(request.url).origin);
    if ('error' in result) {
      return NextResponse.json({ error: 'You’re already on Plus. Nice!' }, { status: 409 });
    }
    return NextResponse.json({ url: result.url });
  } catch (error) {
    console.error('[plus] could not start checkout:', (error as Error).message);
    return NextResponse.json({ error: 'Checkout couldn’t open. Please try again.' }, { status: 502 });
  }
}
