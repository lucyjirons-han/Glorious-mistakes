'use client';

import { BadgeCheck, Theater } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import type { RehearsalStatus } from '@/lib/rehearsal';
import { loadSupabase } from '@/lib/supabase';
import { Icon } from './Icon';

/**
 * The Plus card's button on /pricing. Plus can't be bought yet (admins give it out on the admin
 * page), so everyone else is pointed to the newsletter; people who have it go to rehearsals.
 */
export function PlusAction() {
  const { user, ready } = useAuth();
  const [plus, setPlus] = useState(false);

  useEffect(() => {
    if (!ready || !user) {
      setPlus(false);
      return;
    }
    let live = true;
    void (async () => {
      const supabase = await loadSupabase();
      const { data } = (await supabase?.rpc('my_rehearsal_status')) ?? { data: null };
      if (live) setPlus((data as RehearsalStatus | null)?.plan === 'plus');
    })().catch(() => undefined);
    return () => {
      live = false;
    };
  }, [ready, user]);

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
