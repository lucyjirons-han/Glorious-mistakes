import { NextResponse } from 'next/server';
import { fromThisSite } from '@/lib/gemini';
import { accountFromRequest, createPortalSession } from '@/lib/plus-server';

/** "Manage or cancel Plus": opens Stripe's Customer Portal for the logged-in person. */
export async function POST(request: Request) {
  if (!fromThisSite(request)) return NextResponse.json({ error: 'Invalid request.' }, { status: 403 });
  const account = await accountFromRequest(request);
  if (!account) return NextResponse.json({ error: 'Log in with Google first.' }, { status: 401 });

  try {
    const url = await createPortalSession(account, new URL(request.url).origin);
    if (!url) return NextResponse.json({ error: 'There’s no Plus subscription on this account.' }, { status: 404 });
    return NextResponse.json({ url });
  } catch (error) {
    console.error('[plus] could not open the billing portal:', (error as Error).message);
    return NextResponse.json({ error: 'Couldn’t open your billing page. Please try again.' }, { status: 502 });
  }
}
