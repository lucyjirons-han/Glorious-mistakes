import type { Metadata } from 'next';
import { ArrowLeft, PartyPopper, SearchX } from 'lucide-react';
import Link from 'next/link';
import { Icon, IconBadge } from '@/components/Icon';
import { PosterDownloadButton } from '@/components/PosterBuyButton';
import { POSTER_PACK, POSTERS, posterImage } from '@/lib/posters';
import { isPaidPosterOrder } from '@/lib/posters-server';
import { pageMetadata } from '@/lib/site';

export const metadata: Metadata = pageMetadata({
  title: 'Your poster pack',
  description: 'Download your Glorious Mistakes poster pack.',
  path: `${POSTER_PACK.path}/thanks`,
  noindex: true,
});

interface ThanksPageProps {
  searchParams: Promise<{ session_id?: string | string[]; error?: string | string[] }>;
}

/**
 * Where Stripe sends people after paying, with the Checkout Session id in the link. The server
 * checks with Stripe that it's a paid poster pack order before showing the download button, so
 * the link keeps working as the buyer's way back to their download.
 */
export default async function PosterThanksPage({ searchParams }: ThanksPageProps) {
  const params = await searchParams;
  const sessionId = typeof params.session_id === 'string' ? params.session_id : undefined;
  const paid = await isPaidPosterOrder(sessionId);
  const downloadFailed = params.error === 'download';

  return (
    <div className="container page page--narrow">
      {paid && sessionId ? (
        <section className="poster-receipt" aria-labelledby="receipt-title">
          <div className="poster-receipt__thumbs" aria-hidden="true">
            {POSTERS.slice(0, 3).map((p) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={p.slug} src={posterImage(p.slug)} alt="" width={560} height={792} />
            ))}
          </div>
          <IconBadge icon={PartyPopper} tone="sun" size="lg" />
          <h1 id="receipt-title" className="poster-receipt__title">
            Thanks! Your posters are ready.
          </h1>
          <p className="poster-receipt__lead">
            Six {POSTER_PACK.paper} posters in one PDF. Print as many copies as your walls can handle.
          </p>
          {downloadFailed && (
            <p className="poster-receipt__error" role="alert">
              The download didn&rsquo;t start, sorry. Please try again in a minute.
            </p>
          )}
          <PosterDownloadButton sessionId={sessionId} />
          <p className="poster-receipt__note">
            Bookmark this page to download again later. Stripe will email your receipt.
          </p>
        </section>
      ) : (
        <section className="poster-receipt" aria-labelledby="receipt-title">
          <IconBadge icon={SearchX} tone="blush" size="lg" />
          <h1 id="receipt-title" className="poster-receipt__title">
            We couldn&rsquo;t find that order
          </h1>
          <p className="poster-receipt__lead">
            This link doesn&rsquo;t match a paid poster pack. If you&rsquo;ve just paid, check the link
            came from the checkout page, or try again in a moment.
          </p>
          <Link href={POSTER_PACK.path} className="btn btn--primary btn--lg">
            Go to the poster pack
          </Link>
        </section>
      )}

      <p className="poster-receipt__back">
        <Link href="/feed" className="btn btn--ghost">
          <Icon icon={ArrowLeft} size={18} /> Back to the feed
        </Link>
      </p>
    </div>
  );
}
