import { createHmac } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { bad, visitorAddress } from './gemini';

/**
 * Server-only: the daily limits on the AI features (the lesson finder and "Test your style"
 * share them). Guests get fewer requests a day than people logged in with Google, and the whole
 * site has a daily total on top. The counting happens in Supabase's `use_ai_allowance` function,
 * so it holds across every server, and the limits are in its `ai_limits` table.
 */

/** Which limit was reached, sent to the page so it can offer guests the login. */
export type AiLimit = 'guest' | 'account' | 'site';

const LIMIT_MESSAGES: Record<AiLimit, string> = {
  guest: 'You’ve used up today’s AI goes for guests. Log in with Google for more, or come back tomorrow.',
  account: 'You’ve used up today’s AI goes. They top back up tomorrow.',
  site: 'Our AI helper has had a huge day and clocked off. Please try again tomorrow.',
};

const TIMEOUT_MS = 5_000;

/**
 * A stand-in for a guest's IP address. It's scrambled with a secret and the date, so the address
 * itself is never stored and one day's can't be matched with the next.
 */
function guestKey(request: Request, secret: string): string {
  const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Australia/Sydney' });
  return createHmac('sha256', secret).update(`${day}|${visitorAddress(request)}`).digest('hex');
}

/**
 * Counts one AI request. Returns null when it can go ahead, or the response to send instead.
 * Call it last, just before asking Gemini, so rejected requests don't use up anyone's goes.
 */
export async function checkAllowance(request: Request, secret: string, tag: string): Promise<NextResponse | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  // No database (and so no accounts): only the in-memory limits in ./gemini.ts apply.
  if (!url || !key) return null;

  const ask = (authorization: string | null) =>
    createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: authorization ? { headers: { Authorization: authorization } } : undefined,
    })
      .rpc('use_ai_allowance', { guest_key: guestKey(request, secret) })
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS));

  // Supabase checks the login token itself. One that's expired or made up counts as a guest.
  const authorization = request.headers.get('authorization');
  let result = await ask(authorization);
  if (result.error && result.status === 401 && authorization) result = await ask(null);

  if (result.data === 'ok') return null;
  if (result.data === 'guest' || result.data === 'account' || result.data === 'site') {
    const limit: AiLimit = result.data;
    return NextResponse.json({ error: LIMIT_MESSAGES[limit], limit }, { status: 429 });
  }
  // Without a count we can't tell what's been spent, so stop rather than risk the cost.
  console.error(`[${tag}] couldn't check the daily limit:`, result.error?.code, result.error?.message);
  return bad('Our AI helper isn’t available right now. Please try again soon.', 503);
}

const REHEARSAL_MESSAGES = {
  free: 'Rehearsals are part of Plus. Your plan doesn’t include them right now.',
  missing: 'That rehearsal has finished. Start a new one to keep practising.',
  done: 'That’s all the replies for this rehearsal. Time for your feedback!',
  site: 'Our AI helper has had a huge day and clocked off. Please try again tomorrow.',
} as const;

/** Which rehearsal limit was reached, sent to the page so it can move on to the feedback. */
export type RehearsalLimit = keyof typeof REHEARSAL_MESSAGES;

/**
 * Counts one AI reply in a Plus rehearsal (or its closing feedback), in Supabase's
 * `use_rehearsal_reply`. Rehearsals have their own limits (per month, per rehearsal and a
 * site-wide daily total), so they don't use up anyone's free AI goes. Returns null when it can go
 * ahead, or the response to send instead. Call it just before asking Gemini.
 */
export async function checkRehearsalAllowance(
  request: Request,
  rehearsalId: string,
  kind: 'reply' | 'feedback',
  tag: string,
): Promise<NextResponse | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const authorization = request.headers.get('authorization');
  if (!url || !key || !authorization) return NextResponse.json({ error: REHEARSAL_MESSAGES.free, limit: 'free' }, { status: 403 });

  const result = await createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  })
    .rpc('use_rehearsal_reply', { rehearsal: rehearsalId, kind })
    .abortSignal(AbortSignal.timeout(TIMEOUT_MS));

  if (result.data === 'ok') return null;
  if (typeof result.data === 'string' && result.data in REHEARSAL_MESSAGES) {
    const limit = result.data as RehearsalLimit;
    return NextResponse.json(
      { error: REHEARSAL_MESSAGES[limit], limit },
      { status: limit === 'free' ? 403 : limit === 'missing' ? 404 : 429 },
    );
  }
  if (result.status === 401) return NextResponse.json({ error: REHEARSAL_MESSAGES.free, limit: 'free' }, { status: 403 });
  console.error(`[${tag}] couldn't check the rehearsal limit:`, result.error?.code, result.error?.message);
  return bad('Our AI helper isn’t available right now. Please try again soon.', 503);
}
