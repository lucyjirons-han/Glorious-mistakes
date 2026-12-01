/** The feed's sort orders, shared by the server page (which reads ?sort=) and the view. */
export const FEED_SORTS = [
  { id: 'newest', label: 'Newest' },
  { id: 'relatable', label: 'Most relatable' },
  { id: 'cringe', label: 'Most cringe' },
] as const;

export type FeedSort = (typeof FEED_SORTS)[number]['id'];

export function isFeedSort(value: unknown): value is FeedSort {
  return FEED_SORTS.some((s) => s.id === value);
}
