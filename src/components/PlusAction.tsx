'use client';

import { BadgeCheck, Theater } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import type { RehearsalStatus } from '@/lib/rehearsal';
import { loadSupabase } from '@/lib/supabase';
import { Icon } from './Icon';

/**
 * The logged-in visitor's plan: null while loading, for guests, or if it couldn't be checked.
 * Only for showing the right button; the server checks the plan again before any rehearsal.
 */
export function usePlan(): RehearsalStatus['plan'] | null {
  const { user, ready } = useAuth();
  const [plan, setPlan] = useState<RehearsalStatus['plan'] | null>(null);

  useEffect(() => {
    if (!ready || !user) {
      setPlan(null);
      return;
    }
    let live = true;
    void (async () => {
      const supabase = await loadSupabase();
      const { data } = (await supabase?.rpc('my_rehearsal_status')) ?? { data: null };
      if (live) setPlan((data as RehearsalStatus | null)?.plan ?? null);
    })().catch(() => undefined);
    return () => {
      live = false;
    };
  }, [ready, user]);

  return plan;
}

/**
 * The Plus card's button on /pricing. Plus can't be bought yet (admins give it out on the admin
 * page), so everyone else is pointed to the newsletter; people who have it go to rehearsals.
 */
export function PlusAction() {
  const plus = usePlan() === 'plus';

  if (plus) {
    return (
      <div className="plan__current">
        <p className="plan__current-note">
          <Icon icon={BadgeCheck} size={18} /> You&rsquo;re on Plus
        </p>
        <Link href="/rehearse" className="btn btn--accent btn--lg plan__action">
          <Icon icon={Theater} size={18} /> Rehearse a conversation
        </Link>
      </div>
    );
  }

  return (
    <a href="#newsletter" className="btn btn--accent btn--lg plan__action">
      Tell me when it opens
    </a>
  );
}
