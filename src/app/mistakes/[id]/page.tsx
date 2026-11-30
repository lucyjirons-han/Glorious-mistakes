import type { Metadata } from 'next';
import { summarise } from '@/lib/constants';
import { getPublicMistake } from '@/lib/mistakes-server';
import { pageMetadata } from '@/lib/site';
import { MistakeView } from './MistakeView';

interface MistakePageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: MistakePageProps): Promise<Metadata> {
  const { id } = await params;
  const mistake = await getPublicMistake(decodeURIComponent(id));

  // Not public (or not there). It may be a private entry its owner is opening, which loads in
  // their browser, so the page still renders, but search engines are told to leave it out.
  if (!mistake) {
    return {
      title: 'A glorious mistake',
      description: 'A stuff-up, the lesson it taught, and a few people saying “been there”.',
      robots: { index: false, follow: true },
    };
  }

  return pageMetadata({
    title: mistake.title,
    description: summarise(mistake.whatHappened),
    path: `/mistakes/${encodeURIComponent(mistake.id)}`,
    openGraph: { type: 'article', publishedTime: mistake.createdAt },
  });
}

/**
 * Public entries are loaded on the server so they arrive in the page's HTML. Rendered on every
 * request, so an entry that's made private or deleted disappears straight away.
 */
export default async function MistakePage({ params }: MistakePageProps) {
  const { id } = await params;
  const decoded = decodeURIComponent(id);
  const initial = await getPublicMistake(decoded);
  // Keyed so moving between entries starts each page fresh (copy status, confirm step…).
  return <MistakeView key={decoded} id={decoded} initial={initial} />;
}
