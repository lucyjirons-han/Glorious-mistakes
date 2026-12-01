'use client';

import { Dices, Hand, Search, SearchX } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BeenThereButton } from '@/components/BeenThereButton';
import { CategoryFilter } from '@/components/CategoryFilter';
import { EmptyState } from '@/components/EmptyState';
import { Icon } from '@/components/Icon';
import { MistakeCard, mistakeHref } from '@/components/MistakeCard';
import { useMistakes } from '@/lib/store';
import type { CategoryId } from '@/lib/types';
import { FEED_SORTS, type FeedSort } from './sorts';

/** How many cards to show at first, and how many more each "Show more" adds. */
const PAGE_SIZE = 24;

interface FeedViewProps {
  initialCategory: CategoryId | 'all';
  initialQuery: string;
  initialSort: FeedSort;
}

const countText = (n: number) => (n === 1 ? '1 glorious mistake' : `${n} glorious mistakes`);

export function FeedView({ initialCategory, initialQuery, initialSort }: FeedViewProps) {
  const { publicFeed, beenThereCount } = useMistakes();
  const router = useRouter();
  // The category, search and sort live in the URL (/feed?category=food&q=egg&sort=cringe) so
  // they survive going back from an entry and can be shared. The server page reads them on
  // arrival; after that, changes just rewrite the address, so filtering stays instant.
  const [category, setCategory] = useState(initialCategory);
  const [query, setQuery] = useState(initialQuery);
  const [sort, setSort] = useState<FeedSort>(initialSort);
  const [shown, setShown] = useState(PAGE_SIZE);
  // Where focus goes after "Show more": the first of the new cards.
  const firstNew = useRef<number | null>(null);
  const grid = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const url = new URL(window.location.href);
    const set = (key: string, value: string, fallback: string) =>
      value === fallback ? url.searchParams.delete(key) : url.searchParams.set(key, value);
    set('category', category, 'all');
    set('q', query.trim(), '');
    set('sort', sort, 'newest');
    // Next.js supports the native History API and keeps its router in step with it.
    if (url.href !== window.location.href) window.history.replaceState(null, '', url);
  }, [category, query, sort]);

  // A new search, filter or sort starts again from the top of the list.
  const resetShown = useCallback(() => setShown(PAGE_SIZE), []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = publicFeed.filter(
      (m) =>
        (category === 'all' || m.category === category) &&
        (!q || [m.title, m.whatHappened, m.lesson].some((t) => t.toLowerCase().includes(q))),
    );
    if (sort === 'relatable') return [...filtered].sort((a, b) => beenThereCount(b) - beenThereCount(a));
    if (sort === 'cringe') return [...filtered].sort((a, b) => b.cringe - a.cringe);
    return filtered;
  }, [publicFeed, category, query, sort, beenThereCount]);

  // Screen readers hear the count once typing pauses, not after every letter.
  const [announced, setAnnounced] = useState(() => countText(results.length));
  useEffect(() => {
    const timer = window.setTimeout(() => setAnnounced(countText(results.length)), 700);
    return () => window.clearTimeout(timer);
  }, [results.length]);

  useEffect(() => {
    if (firstNew.current === null) return;
    const link = grid.current?.children[firstNew.current]?.querySelector<HTMLAnchorElement>('.card__link');
    firstNew.current = null;
    link?.focus();
  }, [shown]);

  const filtered = category !== 'all' || query.trim() !== '';
  const clearFilters = () => {
    setCategory('all');
    setQuery('');
    resetShown();
  };

  const surprise = () => {
    const pool = results.length ? results : publicFeed;
    if (!pool.length) return;
    router.push(mistakeHref(pool[Math.floor(Math.random() * pool.length)].id));
  };

  const visible = results.slice(0, shown);

  return (
    <div className="container page">
      <header className="page-header page-header--split">
        <div>
          <p className="eyebrow">
            Public feed
          </p>
          <h1 className="page-header__title">Everyone stuffs up</h1>
          <p className="page-header__lead">
            Real mistakes from real humans. Tap <strong className="nowrap"><Icon icon={Hand} size={18} className="inline-icon" /> Been there</strong> when one hits a little
            too close to home.
          </p>
        </div>
        <button type="button" className="btn btn--accent" onClick={surprise}>
          <Icon icon={Dices} size={18} /> Surprise me
        </button>
      </header>

      <section className="toolbar" aria-label="Search and filter">
        <div className="toolbar__row">
          <div className="field field--inline toolbar__search">
            <label htmlFor="feed-search" className="sr-only">
              Search mistakes
            </label>
            <Icon icon={Search} size={18} className="toolbar__search-icon" />
            <input
              id="feed-search"
              type="search"
              className="input"
              placeholder="Search mistakes and lessons…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                resetShown();
              }}
            />
          </div>
          <div className="field field--inline">
            <label htmlFor="feed-sort" className="toolbar__label">
              Sort by
            </label>
            <select
              id="feed-sort"
              className="input input--select"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as FeedSort);
                resetShown();
              }}
            >
              {FEED_SORTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <CategoryFilter
          value={category}
          onChange={(next) => {
            setCategory(next);
            resetShown();
          }}
        />
      </section>

      <p className="results-count">
        <span aria-hidden="true">{countText(results.length)}</span>
        <span className="sr-only" aria-live="polite">
          {announced}
        </span>
      </p>

      {results.length > 0 ? (
        <>
          <div ref={grid} className="card-grid" data-reveal-each>
            {visible.map((m) => (
              <MistakeCard key={m.id} mistake={m}>
                <BeenThereButton mistake={m} />
              </MistakeCard>
            ))}
          </div>
          <div className="feed-more">
            {shown < results.length ? (
              <>
                <p className="feed-more__count">
                  Showing {visible.length} of {results.length}
                </p>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => {
                    firstNew.current = shown;
                    setShown((n) => n + PAGE_SIZE);
                  }}
                >
                  Show more mistakes
                </button>
              </>
            ) : (
              results.length > PAGE_SIZE && (
                <p className="feed-more__count">
                  That&rsquo;s the lot. All {results.length} of them. Got one to add?{' '}
                  <Link href="/log">Log yours</Link>
                </p>
              )
            )}
          </div>
        </>
      ) : (
        <EmptyState
          icon={SearchX}
          title="No mistakes match that… yet"
          action={
            <div className="btn-row btn-row--center">
              {filtered && (
                <button type="button" className="btn btn--primary" onClick={clearFilters}>
                  Clear search and filters
                </button>
              )}
              <Link href="/log" className={`btn ${filtered ? 'btn--ghost' : 'btn--primary'}`}>
                Be the first to share one
              </Link>
            </div>
          }
        >
          <p>Try a different search or category.</p>
        </EmptyState>
      )}
    </div>
  );
}
