import type { Metadata } from 'next';
import { Hourglass, PartyPopper, Theater } from 'lucide-react';
import Link from 'next/link';
import { Icon, IconBadge } from '@/components/Icon';
import { PLUS } from '@/lib/plans';
import { confirmPlusCheckout } from '@/lib/plus-server';
import { pageMetadata } from '@/lib/site';

export const metadata: Metadata = pageMetadata({
  title: 'Welcome to Plus',
  description: 'You’re on Glorious Mistakes Plus.',
  path: '/plus/welcome',
  noindex: true,
});

interface WelcomePageProps {
  searchParams: Promise<{ session_id?: string | string[] }>;
}

/**
 * Where Stripe sends people after subscribing. The server checks the Checkout Session with
 * Stripe and records the subscription straight away, so Plus works before the webhook arrives.
 */
export default async function PlusWelcomePage({ searchParams }: WelcomePageProps) {
  const params = await searchParams;
  const sessionId = typeof params.session_id === 'string' ? params.session_id : undefined;
  const active = await confirmPlusCheckout(sessionId);

  return (
    <div className="container page page--narrow">
      {active ? (
        <section className="poster-receipt" aria-labelledby="welcome-title">
          <IconBadge icon={PartyPopper} tone="sun" size="lg" />
          <h1 id="welcome-title" className="poster-receipt__title">
            Welcome to Plus!
          </h1>
          <p className="poster-receipt__lead">
            You&rsquo;ve got {PLUS.rehearsalsPerMonth} rehearsals a month. Pick a mistake you&rsquo;ve logged
            and practise the conversation before you have it for real.
          </p>
          <Link href="/rehearse" className="btn btn--primary btn--lg">
            <Icon icon={Theater} size={18} /> Start a rehearsal
          </Link>
          <p className="poster-receipt__note">
            Stripe will email your receipt. You can change or cancel Plus any time in{' '}
            <Link href="/settings#plan">Settings</Link>.
          </p>
        </section>
      ) : (
        <section className="poster-receipt" aria-labelledby="welcome-title">
          <IconBadge icon={Hourglass} tone="sky" size="lg" />
          <h1 id="welcome-title" className="poster-receipt__title">
            Nearly there
          </h1>
          <p className="poster-receipt__lead">
            We couldn&rsquo;t confirm your subscription just yet. If you&rsquo;ve just paid, give it a minute and
            check your plan in Settings. You won&rsquo;t be charged twice.
          </p>
          <Link href="/settings#plan" className="btn btn--primary btn--lg">
            Check my plan
          </Link>
        </section>
      )}
    </div>
  );
}
