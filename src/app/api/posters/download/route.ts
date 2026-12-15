import { NextResponse } from 'next/server';
import { isPaidPosterOrder, posterDownloadLink } from '@/lib/posters-server';

/**
 * The download button on /posters/thanks. Checks with Stripe that the order is paid, then sends
 * the browser to a link to the PDF that only works for a minute. Without a paid order it goes
 * back to the thank-you page, which explains.
 */
export async function GET(request: Request) {
  const sessionId = new URL(request.url).searchParams.get('session_id') ?? undefined;
  const thanks = new URL('/posters/thanks', request.url);
  if (sessionId) thanks.searchParams.set('session_id', sessionId);

  if (!(await isPaidPosterOrder(sessionId))) {
    return NextResponse.redirect(thanks, 303);
  }

  const link = await posterDownloadLink();
  if (!link) {
    thanks.searchParams.set('error', 'download');
    return NextResponse.redirect(thanks, 303);
  }

  const response = NextResponse.redirect(link, 303);
  response.headers.set('Cache-Control', 'no-store');
  return response;
}
