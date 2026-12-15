'use client';

import { Download, LoaderCircle, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { POSTER_PACK } from '@/lib/posters';
import { Icon } from './Icon';
import { useToast } from './Toast';

/**
 * "Buy the pack" button. Asks the server to open a Stripe Checkout, then goes there. After
 * paying, Stripe sends the buyer to /posters/thanks to download.
 */
export function PosterBuyButton({ className = '' }: { className?: string }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function buy() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch('/api/posters/checkout', { method: 'POST' });
      const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !body.url) throw new Error(body.error || 'Checkout couldn’t open. Please try again.');
      window.location.assign(body.url);
      // Stay "busy" while the browser leaves for Stripe.
    } catch (error) {
      toast((error as Error).message);
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      className={`btn btn--accent btn--lg poster-buy ${className}`.trim()}
      onClick={buy}
      aria-busy={busy}
      disabled={busy}
    >
      <Icon icon={busy ? LoaderCircle : ShoppingBag} size={20} className={busy ? 'spin' : undefined} />
      {busy ? 'Opening checkout…' : `Buy the pack · $${POSTER_PACK.priceAud}`}
    </button>
  );
}

/** The download button shown after paying. The route checks the payment again. */
export function PosterDownloadButton({ sessionId }: { sessionId: string }) {
  return (
    <a
      href={`/api/posters/download?session_id=${encodeURIComponent(sessionId)}`}
      className="btn btn--primary btn--lg poster-download"
    >
      <Icon icon={Download} size={20} />
      Download the posters
      <span className="poster-download__meta">PDF · {POSTER_PACK.fileSize}</span>
    </a>
  );
}
