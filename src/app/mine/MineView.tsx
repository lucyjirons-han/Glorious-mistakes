'use client';

import { CalendarDays, EyeOff, Globe, Hand, History, Lightbulb, Lock, NotebookPen, Sprout, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { BeenThereButton } from '@/components/BeenThereButton';
import { EmptyState } from '@/components/EmptyState';
import { Icon, IconBadge } from '@/components/Icon';
import { MistakeCard, mistakeHref } from '@/components/MistakeCard';
import { QuizStyleNudge } from '@/components/QuizStyleNudge';
import { useToast } from '@/components/Toast';
import { useMistakes } from '@/lib/store';
import type { Mistake, Visibility } from '@/lib/types';

type Filter = 'all' | Visibility;

const FILTERS: { id: Filter; label: string; icon?: LucideIcon }[] = [
  { id: 'all', label: 'All' },
  { id: 'public', label: 'Shared', icon: Globe },
  { id: 'private', label: 'Private', icon: Lock },
];

export function MineView() {
  const { ready, mine, beenThereCount } = useMistakes();
  const [filter, setFilter] = useState<Filter>('all');
  // Deleting removes the card (and the button that had focus), so focus moves here instead.
  const entriesHeading = useRef<HTMLHeadingElement>(null);

  const header = (
    <header className="page-header page-header--split">
      <div>
        <p className="eyebrow">
          Your collection
        </p>
        <h1 className="page-header__title">My glorious mistakes</h1>
        <p className="page-header__lead">Every stuff-up, every lesson. Look how much you&rsquo;ve learned.</p>
      </div>
      <Link href="/log" className="btn btn--primary">
        Log a mistake
      </Link>
    </header>
  );

  if (!ready) {
    return (
      <div className="container page" aria-busy="true">
        {header}
        <div className="card-grid">
          {[0, 1, 2].map((i) => (
            <div key={i} className="card card--skeleton" />
          ))}
        </div>
      </div>
    );
  }

  if (mine.length === 0) {
    return (
      <div className="container page">
        {header}
        <EmptyState
          icon={Sprout}
          tone="sage"
          title="A suspiciously perfect record"
          action={
            <Link href="/log" className="btn btn--primary btn--lg">
              Log your first mistake
            </Link>
          }
        >
          <p>No mistakes logged yet. We both know that can&rsquo;t be true.</p>
        </EmptyState>
        <QuizStyleNudge />
      </div>
    );
  }

  const shared = mine.filter((m) => m.visibility === 'public');
  const now = new Date();
  const thisMonth = mine.filter((m) => {
    const d = new Date(m.createdAt);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }).length;
  const stats = [
    { label: 'Mistakes logged', value: mine.length, icon: NotebookPen },
    { label: 'Logged this month', value: thisMonth, icon: CalendarDays },
    { label: 'Shared to the feed', value: shared.length, icon: Globe },
    { label: '“Been there”s received', value: shared.reduce((n, m) => n + beenThereCount(m), 0), icon: Hand },
  ];
  const visible = filter === 'all' ? mine : mine.filter((m) => m.visibility === filter);

  return (
    <div className="container page">
      {header}

      <section aria-labelledby="stats-title">
        <h2 id="stats-title" className="sr-only">
          Your stats
        </h2>
        <ul className="stats" data-reveal data-reveal-stagger>
          {stats.map((s) => (
            <li key={s.label} className="stat">
              <IconBadge icon={s.icon} tone="white" className="stat__icon" />
              <span className="stat__value">{s.value}</span>
              <span className="stat__label">{s.label}</span>
            </li>
          ))}
        </ul>
      </section>

      <LookBack mistakes={mine} />

      <QuizStyleNudge />

      <section aria-labelledby="entries-title">
        <div className="section__header section__header--compact">
          <h2 id="entries-title" ref={entriesHeading} tabIndex={-1} className="section__title section__title--sm">
            Entries
          </h2>
          <div className="chip-group" role="group" aria-label="Show entries">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                className="chip"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
              >
                {f.icon && <Icon icon={f.icon} size={16} />}
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {visible.length > 0 ? (
          <div className="card-grid" data-reveal-each>
            {visible.map((m) => (
              <MistakeCard key={m.id} mistake={m}>
                <OwnerActions mistake={m} onDelete={() => entriesHeading.current?.focus()} />
              </MistakeCard>
            ))}
          </div>
        ) : (
          <EmptyState icon={EyeOff} title={filter === 'public' ? 'Nothing shared yet' : 'Nothing private yet'}>
            <p>Switch a mistake&rsquo;s visibility from its card.</p>
          </EmptyState>
        )}
      </section>
    </div>
  );
}

function OwnerActions({ mistake, onDelete }: { mistake: Mistake; onDelete: () => void }) {
  const { setVisibility, deleteMistake } = useMistakes();
  const toast = useToast();
  const isPublic = mistake.visibility === 'public';

  return (
    <>
      {isPublic && <BeenThereButton mistake={mistake} />}
      <div className="owner-actions">
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => {
            const previous = mistake.visibility;
            setVisibility(mistake.id, isPublic ? 'private' : 'public');
            toast(isPublic ? 'Now private' : 'Shared to the feed', {
              action: { label: 'Undo', onAction: () => setVisibility(mistake.id, previous) },
            });
          }}
        >
          {isPublic ? 'Make private' : 'Share'}
          <span className="sr-only"> “{mistake.title}”</span>
        </button>
        <Link href={`/log?edit=${encodeURIComponent(mistake.id)}`} className="btn btn--ghost btn--sm">
          Edit<span className="sr-only"> “{mistake.title}”</span>
        </Link>
        <button
          type="button"
          className="btn btn--ghost btn--sm btn--danger-text"
          onClick={() => {
            const undo = deleteMistake(mistake.id);
            onDelete();
            toast('Mistake deleted. Poof!', { action: { label: 'Undo', onAction: undo } });
          }}
        >
          Delete<span className="sr-only"> “{mistake.title}”</span>
        </button>
      </div>
    </>
  );
}

const DAY = 24 * 60 * 60 * 1000;

/** "3 weeks", "5 months", "a year": roughly how long ago a date was. */
function timeAgo(iso: string, now: Date): string {
  const days = Math.floor((now.getTime() - new Date(iso).getTime()) / DAY);
  if (days < 60) {
    const weeks = Math.round(days / 7);
    return `${weeks} weeks`;
  }
  if (days < 365) return `${Math.round(days / 30.4)} months`;
  const years = Math.floor(days / 365);
  return years === 1 ? 'a year' : `${years} years`;
}

/**
 * An older entry to look back on, so lessons get a second look. Changes once a day, and only
 * shows once there's an entry at least a month old.
 */
function LookBack({ mistakes }: { mistakes: Mistake[] }) {
  const now = new Date();
  const old = mistakes.filter((m) => now.getTime() - new Date(m.createdAt).getTime() >= 30 * DAY);
  if (!old.length) return null;
  const today = Math.floor(now.getTime() / DAY);
  const pick = old[today % old.length];

  return (
    <section className="look-back" aria-labelledby="look-back-title">
      <IconBadge icon={History} tone="white" size="lg" className="look-back__icon" />
      <div className="look-back__body">
        <h2 id="look-back-title" className="look-back__title">
          {timeAgo(pick.createdAt, now)} ago, you learned&hellip;
        </h2>
        <p className="look-back__lesson">
          <Icon icon={Lightbulb} size={18} className="inline-icon" /> {pick.lesson}
        </p>
        <p className="look-back__from">
          From <Link href={mistakeHref(pick.id)}>{pick.title}</Link>. Did it stick?
        </p>
      </div>
    </section>
  );
}
