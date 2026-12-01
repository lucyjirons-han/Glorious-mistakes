import type { Metadata } from 'next';
import { isCategoryId } from '@/lib/constants';
import { pageMetadata } from '@/lib/site';
import { FeedView } from './FeedView';
import { isFeedSort } from './sorts';

export const metadata: Metadata = pageMetadata({
  title: 'Public feed',
  description: 'Real stuff-ups from real humans. React with “been there” when one hits close to home.',
  path: '/feed',
});

interface FeedPageProps {
  searchParams: Promise<{ category?: string | string[]; q?: string | string[]; sort?: string | string[] }>;
}

/**
 * The category, search and sort are read here on the server (/feed?category=food&q=egg), so
 * the page arrives with the feed already in the HTML. Reading them in the browser with
 * useSearchParams() would make Next pre-render only an empty placeholder.
 */
export default async function FeedPage({ searchParams }: FeedPageProps) {
  const { category, q, sort } = await searchParams;
  const initialCategory = typeof category === 'string' && isCategoryId(category) ? category : 'all';
  const initialQuery = typeof q === 'string' ? q.slice(0, 100) : '';
  const initialSort = isFeedSort(sort) ? sort : 'newest';
  // Keyed so following a link to another category (e.g. a card's category tag) starts afresh.
  return (
    <FeedView
      key={initialCategory}
      initialCategory={initialCategory}
      initialQuery={initialQuery}
      initialSort={initialSort}
    />
  );
}
