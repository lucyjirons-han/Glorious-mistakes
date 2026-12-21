import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site';
import { RehearseView } from './RehearseView';

export const metadata: Metadata = pageMetadata({
  title: 'Rehearse the conversation',
  description: 'Practise the awkward follow-up to a mistake with an AI playing your boss, client or colleague.',
  path: '/rehearse',
  // Personal and behind Plus: keep it out of search results.
  noindex: true,
});

export default async function RehearsePage({ searchParams }: { searchParams: Promise<{ mistake?: string | string[] }> }) {
  const { mistake } = await searchParams;
  const id = typeof mistake === 'string' ? mistake : '';
  // Keyed so choosing another mistake starts the page fresh.
  return <RehearseView key={id} mistakeId={id} />;
}
