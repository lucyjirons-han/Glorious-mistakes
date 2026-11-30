import { createClient } from '@supabase/supabase-js';
import { cache } from 'react';
import { getExampleMistakes } from './examples';
import { avatarSrc, type AvatarSource } from './profiles';
import { rowToMistake, type MistakeRow } from './supabase';
import type { Mistake } from './types';

/** How often (in seconds) the sitemap picks up newly shared entries and profiles. */
export const SITEMAP_REVALIDATE = 3600;

/** The most shared entries the sitemap lists (search engines allow 50,000 per file). */
const SITEMAP_ENTRY_LIMIT = 5000;

/**
 * Reads Supabase on the server as a signed-out visitor, so row level security only ever hands
 * back public entries and public profiles. `revalidate` caches the answer for that many seconds;
 * without it nothing is cached, so an entry made private disappears straight away.
 */
function serverClient(revalidate?: number) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false },
    global: {
      fetch: (input, init) =>
        fetch(input, revalidate ? { ...init, next: { revalidate } } : { ...init, cache: 'no-store' }),
    },
  });
}

/**
 * One public entry (an example or one somebody shared), so its page arrives with the entry in
 * its HTML and search engines can read it. Private entries never come back, so their owners
 * still see them through the browser's own copy. Signed entries link to their author's
 * profile when that profile is public and lists its entries; anonymous ones never do.
 */
export const getPublicMistake = cache(async (id: string): Promise<Mistake | null> => {
  const supabase = serverClient();
  if (!supabase) return (await getExampleMistakes()).find((m) => m.id === id) ?? null;

  try {
    const { data, error } = await supabase
      .from('mistakes')
      .select('*')
      .eq('id', id)
      .eq('visibility', 'public')
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const row = data as MistakeRow;
    const mistake = rowToMistake(row, null);
    if (!row.user_id || !mistake.author.trim()) return mistake;

    const { data: author, error: authorError } = await supabase
      .from('public_profiles')
      .select('username, avatar_source, avatar_url')
      .eq('id', row.user_id)
      .eq('is_public', true)
      .eq('show_entries', true)
      .maybeSingle();
    if (authorError) console.error('[mistakes] could not load the author', authorError.code, authorError.message);
    if (!author) return mistake;
    const { username, avatar_source, avatar_url } = author as {
      username: string;
      avatar_source: AvatarSource;
      avatar_url: string;
    };
    return {
      ...mistake,
      authorProfile: { username, avatarUrl: avatarSrc({ avatarSource: avatar_source, avatarUrl: avatar_url }) },
    };
  } catch (error) {
    console.error('[mistakes] could not load an entry, trying the built-in examples', error);
    return (await getExampleMistakes()).find((m) => m.id === id) ?? null;
  }
});

export interface SitemapLinks {
  /** Entries people have shared publicly (examples are listed separately). */
  entries: { id: string; createdAt: string }[];
  /** Usernames of public profiles. */
  profiles: { username: string; createdAt: string }[];
}

/** Shared entries and public profiles for the sitemap. Empty when Supabase can't be reached. */
export async function getSitemapLinks(): Promise<SitemapLinks> {
  const supabase = serverClient(SITEMAP_REVALIDATE);
  if (!supabase) return { entries: [], profiles: [] };

  const [entries, profiles] = await Promise.all([
    supabase
      .from('mistakes')
      .select('id, created_at')
      .eq('visibility', 'public')
      .not('user_id', 'is', null)
      .order('created_at', { ascending: false })
      .limit(SITEMAP_ENTRY_LIMIT),
    supabase.from('public_profiles').select('username, created_at').eq('is_public', true),
  ]);
  if (entries.error) console.error('[sitemap] could not load entries', entries.error.code, entries.error.message);
  if (profiles.error) console.error('[sitemap] could not load profiles', profiles.error.code, profiles.error.message);

  return {
    entries: ((entries.data ?? []) as { id: string; created_at: string }[]).map((r) => ({
      id: r.id,
      createdAt: r.created_at,
    })),
    profiles: ((profiles.data ?? []) as { username: string; created_at: string }[]).map((r) => ({
      username: r.username,
      createdAt: r.created_at,
    })),
  };
}
