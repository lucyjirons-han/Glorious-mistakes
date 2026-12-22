'use client';

import { BadgeCheck, CircleAlert, CreditCard, FlaskConical, Theater } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { formatDate } from '@/lib/constants';
import { loginHref } from '@/lib/login';
import { PLUS } from '@/lib/plans';
import type { RehearsalStatus } from '@/lib/rehearsal';
import { accountHeaders, loadSupabase } from '@/lib/supabase';
import { Icon } from './Icon';

/**
 * The logged-in visitor's plan details: null while loading, for guests, or if they couldn't be
 * checked. Only for showing the right buttons; the server checks the plan again before any
 * rehearsal or checkout.
 */
export function usePlanStatus(): RehearsalStatus | null {
  const { user, ready } = useAuth();
  const [status, setStatus] = useState<RehearsalStatus | null>(null);

  useEffect(() => {
    if (!ready || !user) {
      setStatus(null);
      return;
    }
    let live = true;
    void (async () => {
      const supabase = await loadSupabase();
      const { data } = (await supabase?.rpc('my_rehearsal_status')) ?? { data: null };
      if (live) setStatus((data as RehearsalStatus | null) ?? null);
    })().catch(() => undefined);
    return () => {
      live = false;
    };
  }, [ready, user]);

  return status;
}

/** Just the plan: 'free', 'plus', or null while loading or for guests. */
export function usePlan(): RehearsalStatus['plan'] | null {
  return usePlanStatus()?.plan ?? null;
}

/** Asks one of the /api/plus routes for a Stripe page and goes there. Returns an error to show. */
async function goToStripe(path: '/api/plus/checkout' | '/api/plus/portal', body?: object): Promise<string> {
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await accountHeaders()) },
      body: JSON.stringify(body ?? {}),
    });
    const data = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
    if (res.ok && data?.url) {
      window.location.assign(data.url);
      return '';
    }
    return data?.error || 'Something went wrong. Please try again.';
  } catch {
    return 'Couldn’t reach the server. Check your connection and try again.';
  }
}

/** A Plus subscription that's been cancelled but still has time to run. */
function endingDate(status: RehearsalStatus | null): string | null {
  if (status?.plan !== 'plus' || status.source !== 'stripe' || !status.endsAt) return null;
  return formatDate(status.endsAt);
}

function ErrorNote({ id, error }: { id: string; error: string }) {
  if (!error) return null;
  return (
    <p id={id} className="field__error" role="alert">
      <Icon icon={CircleAlert} size={16} className="field__error-icon" />
      <span>{error}</span>
    </p>
  );
}

function useStripeButton() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const run = async (which: string, path: '/api/plus/checkout' | '/api/plus/portal', body?: object) => {
    setBusy(which);
    setError('');
    const problem = await goToStripe(path, body);
    // On success the page is already leaving for Stripe, so the button stays busy.
    if (problem) {
      setError(problem);
      setBusy(null);
    }
  };
  return { busy, error, run };
}

/**
 * The Plus card's buttons on /pricing. Without Stripe set up it points to the newsletter; with
 * it, guests are sent to log in first, Free members go to checkout, and Plus members can
 * rehearse or manage their subscription.
 */
export function PlusAction({ checkoutReady, testMode }: { checkoutReady: boolean; testMode: boolean }) {
  const { user, ready } = useAuth();
  const router = useRouter();
  const status = usePlanStatus();
  const { busy, error, run } = useStripeButton();
  const ending = endingDate(status);

  if (status?.plan === 'plus') {
    return (
      <div className="plan__current">
        <p className="plan__current-note">
          <Icon icon={BadgeCheck} size={18} /> {ending ? `You’re on Plus until ${ending}` : 'You’re on Plus'}
        </p>
        <div className="plan__buttons">
          <Link href="/rehearse" className="btn btn--accent btn--lg plan__action">
            <Icon icon={Theater} size={18} /> Rehearse a conversation
          </Link>
          {status.billing && (
            <button
              type="button"
              className="btn"
              disabled={!!busy}
              aria-describedby={error ? 'plus-error' : undefined}
              onClick={() => run('portal', '/api/plus/portal')}
            >
              {busy ? 'Opening…' : ending ? 'Keep Plus' : 'Manage or cancel'}
            </button>
          )}
        </div>
        <ErrorNote id="plus-error" error={error} />
      </div>
    );
  }

  if (!checkoutReady) {
    return (
      <a href="#newsletter" className="btn btn--accent btn--lg plan__action">
        Tell me when it opens
      </a>
    );
  }

  const buy = (interval: 'month' | 'year') => {
    if (ready && !user) {
      router.push(loginHref('/pricing'));
      return;
    }
    void run(interval, '/api/plus/checkout', { interval });
  };

  return (
    <div className="plan__current">
      <div className="plan__buttons">
        <button
          type="button"
          className="btn btn--accent btn--lg plan__action"
          disabled={!!busy || !ready}
          aria-describedby={error ? 'plus-error' : undefined}
          onClick={() => buy('month')}
        >
          {busy === 'month' ? 'Opening checkout…' : `Get Plus, $${PLUS.monthlyAud} a month`}
        </button>
        <button
          type="button"
          className="btn btn--lg"
          disabled={!!busy || !ready}
          aria-describedby={error ? 'plus-error' : undefined}
          onClick={() => buy('year')}
        >
          {busy === 'year' ? 'Opening checkout…' : `Or $${PLUS.yearlyAud} a year`}
        </button>
      </div>
      <ErrorNote id="plus-error" error={error} />
      {testMode && (
        <p className="poster-offer__test">
          <Icon icon={FlaskConical} size={18} />
          <span>
            <strong>Test mode:</strong> payments aren&rsquo;t real yet, so checkout won&rsquo;t take real cards.
          </span>
        </p>
      )}
      <p className="plan__fine-print">
        {user ? 'Secure checkout with Stripe.' : 'You’ll log in with Google first.'} Cancel any time in Settings,
        and you keep Plus until the end of what you&rsquo;ve paid for. See the{' '}
        <Link href="/terms#plus">terms</Link>.
      </p>
    </div>
  );
}

/** The "Your plan" section in Settings: what they're on, and the way to change or cancel it. */
export function PlanSettings() {
  const status = usePlanStatus();
  const { busy, error, run } = useStripeButton();
  const ending = endingDate(status);

  let summary: string;
  if (!status) summary = 'Checking your plan…';
  else if (status.plan === 'plus' && status.source === 'manual') summary = 'You’re on Plus, courtesy of the Glorious Mistakes team.';
  else if (status.plan === 'plus' && ending) summary = `You’re on Plus until ${ending}. It won’t renew, and after that you’ll be back on Free.`;
  else if (status.plan === 'plus') summary = 'You’re on Plus. It renews automatically until you cancel.';
  else summary = 'You’re on Free: log mistakes and get AI help drafting them, at no cost.';

  return (
    <section id="plan" className="settings-plan" aria-labelledby="settings-plan-title">
      <h2 id="settings-plan-title" className="settings-delete__title">
        Your plan
      </h2>
      <p>{summary}</p>
      {status && (
        <div className="settings-plan__buttons">
          {status.billing && (
            <button
              type="button"
              className="btn"
              disabled={!!busy}
              aria-describedby={error ? 'plan-error' : status.plan === 'plus' ? 'plan-hint' : undefined}
              onClick={() => run('portal', '/api/plus/portal')}
            >
              <Icon icon={CreditCard} size={18} />
              {busy
                ? 'Opening…'
                : status.plan !== 'plus'
                  ? 'See past invoices'
                  : ending
                    ? 'Keep Plus'
                    : 'Manage or cancel Plus'}
            </button>
          )}
          {status.plan !== 'plus' && (
            <Link href="/pricing" className="btn btn--accent">
              See Plus
            </Link>
          )}
          {status.plan === 'plus' && (
            <Link href="/rehearse" className="btn btn--ghost">
              <Icon icon={Theater} size={18} /> Rehearse a conversation
            </Link>
          )}
        </div>
      )}
      {status?.billing && status.plan === 'plus' && (
        <p id="plan-hint" className="settings-plan__hint">
          Opens Stripe, where you can cancel, switch between monthly and yearly, change your card or get invoices.
          If you cancel, you keep Plus until the end of what you&rsquo;ve paid for.
        </p>
      )}
      <ErrorNote id="plan-error" error={error} />
    </section>
  );
}
