import type { SupabaseClient } from '@supabase/supabase-js';
import { normaliseCategory } from './constants';
import type { CringeLevel, Mistake, MistakeInput, Visibility } from './types';

/**
 * The browser's Supabase client. Without the env vars there is none, and the site keeps
 * everything in localStorage instead.
 *
 * The library is big, so it's only downloaded when something needs it (loadSupabase()): a page
 * that reads entries, a stored session to restore, or an action like reacting. Visitors read
 * as signed-out guests and are only signed in anonymously when they first react or report
 * (ensureSignedIn()). Logging a mistake needs a Google login (row level security checks it),
 * and row level security keeps each person's private entries to them.
 */

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** True when the env vars are set, whether or not the library has loaded yet. */
export const supabaseConfigured = !!(url && key);

let client: SupabaseClient | null = null;
let loading: Promise<SupabaseClient | null> | null = null;
const listeners = new Set<(client: SupabaseClient) => void>();

/** Downloads the library (once) and returns the client, or null when Supabase isn't set up. */
export function loadSupabase(): Promise<SupabaseClient | null> {
  if (!url || !key) return Promise.resolve(null);
  loading ??= import('@supabase/supabase-js').then(
    ({ createClient }) => {
      client = createClient(url, key);
      for (const listener of listeners) listener(client);
      return client;
    },
    (error) => {
      loading = null; // Let a later call try again.
      throw error;
    },
  );
  return loading;
}

/**
 * The client if it has already loaded, otherwise null. Only for code that runs once someone is
 * logged in (their session loads the library first); everything else uses loadSupabase().
 */
export function getSupabase(): SupabaseClient | null {
  return client;
}

/** Calls `listener` with the client once it has loaded (straight away if it already has). */
export function onSupabaseLoad(listener: (client: SupabaseClient) => void): () => void {
  if (client) listener(client);
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Whether this browser might have a session to restore: Supabase's saved session (or a login in
 * progress) in localStorage, or a login coming back from Google in the address. When it can't,
 * the library doesn't need to load just to find out nobody is signed in.
 */
export function mightHaveSession(): boolean {
  if (!url) return false;
  const storageKey = `sb-${new URL(url).hostname.split('.')[0]}-auth-token`;
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      if (window.localStorage.key(i)?.startsWith(storageKey)) return true;
    }
  } catch {
    return true; // Storage is blocked, so we can't tell: load it and let Supabase decide.
  }
  const params = new URLSearchParams(window.location.search);
  return (
    params.has('code') ||
    params.has('error_description') ||
    /access_token|error_description/.test(window.location.hash)
  );
}

/**
 * The client with someone signed in, signing the visitor in anonymously if nobody is. Throws
 * when Supabase isn't set up or can't be reached.
 */
export async function ensureSignedIn(): Promise<SupabaseClient> {
  const supabase = await loadSupabase();
  if (!supabase) throw new Error('Supabase isn’t configured');
  await ensureUserId(supabase);
  return supabase;
}

/**
 * Headers that tell our own API routes who's logged in (for their daily AI limits). Empty for
 * guests and anonymous visitors, without downloading the library when nobody could be logged in.
 */
export async function accountHeaders(): Promise<Record<string, string>> {
  if (!mightHaveSession()) return {};
  try {
    const supabase = await loadSupabase();
    const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
    if (!data.session || data.session.user.is_anonymous) return {};
    return { Authorization: `Bearer ${data.session.access_token}` };
  } catch {
    return {}; // They'll count as a guest.
  }
}

let pendingUserId: Promise<string> | null = null;

/**
 * Returns the visitor's user id, signing them in anonymously the first time. Calls that
 * overlap share one sign-in, so a page can't create two anonymous users at once.
 */
export function ensureUserId(supabase: SupabaseClient): Promise<string> {
  pendingUserId ??= (async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) return data.session.user.id;
    const { data: signedIn, error } = await supabase.auth.signInAnonymously();
    if (error || !signedIn.user) throw error ?? new Error('Anonymous sign-in failed');
    return signedIn.user.id;
  })().finally(() => {
    pendingUserId = null;
  });
  return pendingUserId;
}

/** A row of the `mistakes` table. */
export interface MistakeRow {
  id: string;
  /** Null for the site's example entries. */
  user_id: string | null;
  title: string;
  what_happened: string;
  lesson: string;
  category: string;
  cringe: number;
  visibility: Visibility;
  author: string;
  created_at: string;
  /** Made-up starting counts for example entries, e.g. {"been-there": 248}. */
  base_reactions?: Record<string, number> | null;
}

export function rowToMistake(row: MistakeRow, userId: string | null): Mistake {
  const { 'been-there': beenThere = 0, ...otherBase } = row.base_reactions ?? {};
  return {
    id: row.id,
    title: row.title,
    whatHappened: row.what_happened,
    lesson: row.lesson,
    category: normaliseCategory(row.category),
    cringe: Math.min(5, Math.max(1, row.cringe)) as CringeLevel,
    visibility: row.visibility,
    author: row.author,
    createdAt: row.created_at,
    baseBeenThere: Number(beenThere) || 0,
    baseReactions: otherBase as Mistake['baseReactions'],
    mine: userId !== null && row.user_id === userId,
  };
}

export function inputToRow(input: MistakeInput) {
  return {
    title: input.title,
    what_happened: input.whatHappened,
    lesson: input.lesson,
    category: input.category,
    cringe: input.cringe,
    visibility: input.visibility,
    author: input.author,
  };
}
