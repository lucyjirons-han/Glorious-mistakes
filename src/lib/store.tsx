'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  baseReactionCount,
  loadMyReactions,
  readJSON,
  saveMyReactions,
  toggleReactionIn,
  writeJSON,
  type MyReactions,
} from './community';
import { useAuth } from './auth';
import { normaliseCategory } from './constants';
import { avatarSrc, type AvatarSource } from './profiles';
import { ensureSignedIn, ensureUserId, getSupabase, inputToRow, loadSupabase, rowToMistake, type MistakeRow } from './supabase';
import type { AuthorProfile, Mistake, MistakeInput, ReactionId, Visibility } from './types';

/**
 * Client-side store for the visitor's own mistakes, other people's public entries and
 * reactions.
 *
 * Nothing loads until a component asks for it with useMistakes(), so pages that don't show
 * entries (About, Learn, FAQ…) skip the database and the Supabase library altogether.
 *
 * With Supabase configured (see ./supabase.ts) everything is saved to the database under the
 * visitor's user id from ./auth.tsx (anonymous, or their account once they log in). Guests
 * who haven't reacted yet have no id and just read public entries. The data reloads whenever
 * the id changes, e.g. after logging in or out. Entries saved on the device by earlier versions are
 * uploaded once. Without Supabase, or if it can't be reached, data stays in localStorage.
 * The site's example entries arrive as a prop, loaded on the server (see ./examples.ts).
 * Writes update the screen straight away and are sent to the database in the background.
 */

const MINE_KEY = 'glorious-mistakes:mine:v1';
/** Set once this device's localStorage entries have been uploaded to the database. */
const UPLOADED_KEY = 'glorious-mistakes:uploaded:v1';
/** How many of other people's public entries to load into the feed. */
const FEED_LIMIT = 200;
/** How long a deleted entry waits before it's really deleted, so it can be undone. */
const UNDO_MS = 10_000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function makeId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  // Fallback v4 UUID, so ids are valid in the database too.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function clean(input: MistakeInput): MistakeInput {
  return {
    ...input,
    title: input.title.trim(),
    whatHappened: input.whatHappened.trim(),
    lesson: input.lesson.trim(),
    author: input.author.trim(),
  };
}

const byNewest = (a: Mistake, b: Mistake) => b.createdAt.localeCompare(a.createdAt);

/** Other people's reactions from the database, keyed by mistake id. */
type ReactionCounts = Record<string, Partial<Record<ReactionId, number>>>;

function loadLocalMine(): Mistake[] {
  const stored = readJSON<Mistake[]>(MINE_KEY, []);
  return Array.isArray(stored)
    ? stored.map((m) => ({ ...m, category: normaliseCategory(m.category) }))
    : [];
}

/** Whether an earlier version left entries or reactions on this device that need uploading. */
function hasLocalDataToUpload(): boolean {
  if (readJSON<boolean>(UPLOADED_KEY, false)) return false;
  return loadLocalMine().length > 0 || Object.keys(loadMyReactions()).length > 0;
}

function logError(action: string, error: unknown) {
  console.error(`Glorious Mistakes: couldn't ${action}`, error);
}

/**
 * Uploads entries and reactions saved on this device by earlier versions, once.
 * Old entries may have non-UUID ids, so those get new ids (and their reactions follow).
 */
async function uploadLocalData(userId: string) {
  const supabase = getSupabase();
  if (!supabase || readJSON<boolean>(UPLOADED_KEY, false)) return;

  const idMap = new Map<string, string>();
  const rows = loadLocalMine().map((m) => {
    const id = UUID.test(m.id) ? m.id : makeId();
    idMap.set(m.id, id);
    return { id, user_id: userId, created_at: m.createdAt, ...inputToRow(clean(m)) };
  });
  if (rows.length) {
    const { error } = await supabase.from('mistakes').upsert(rows, { ignoreDuplicates: true });
    if (error) throw error;
  }

  const reactionRows = Object.entries(loadMyReactions()).flatMap(([mistakeId, list]) =>
    list.map((reaction) => ({
      mistake_id: idMap.get(mistakeId) ?? mistakeId,
      user_id: userId,
      reaction,
    })),
  );
  if (reactionRows.length) {
    const { error } = await supabase
      .from('reactions')
      .upsert(reactionRows, { ignoreDuplicates: true });
    if (error) throw error;
  }

  writeJSON(UPLOADED_KEY, true);
}

/**
 * Public profiles for the authors of these entries, keyed by user id. Only profiles that are
 * public and list their entries come back, and only signed (non-anonymous) entries are looked up.
 */
async function fetchAuthorProfiles(rows: MistakeRow[]): Promise<Map<string, AuthorProfile>> {
  const supabase = getSupabase();
  const found = new Map<string, AuthorProfile>();
  const ids = [
    ...new Set(rows.filter((r) => r.user_id && r.visibility === 'public' && r.author.trim()).map((r) => r.user_id!)),
  ];
  if (!supabase || !ids.length) return found;
  // A few ids per request keeps the query string short.
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 60) chunks.push(ids.slice(i, i + 60));
  const results = await Promise.all(
    chunks.map((chunk) =>
      supabase
        .from('public_profiles')
        .select('id, username, avatar_source, avatar_url')
        .in('id', chunk)
        .eq('is_public', true)
        .eq('show_entries', true),
    ),
  );
  for (const { data, error } of results) {
    if (error) throw error;
    for (const row of data as { id: string; username: string; avatar_source: AvatarSource; avatar_url: string }[]) {
      found.set(row.id, {
        username: row.username,
        avatarUrl: avatarSrc({ avatarSource: row.avatar_source, avatarUrl: row.avatar_url }),
      });
    }
  }
  return found;
}

interface RemoteData {
  mine: Mistake[];
  others: Mistake[];
  reactions: MyReactions;
  counts: ReactionCounts;
}

/** Stands in for a query a guest (no user id) has no need to make. */
const NOTHING = Promise.resolve({ data: [], error: null });

/** Loads the feed, plus the visitor's own entries and reactions when they have a user id. */
async function fetchRemote(examples: Mistake[], userId: string | null): Promise<RemoteData | null> {
  const supabase = await loadSupabase();
  if (!supabase) return null;
  if (userId) await uploadLocalData(userId);

  const others = supabase
    .from('mistakes')
    .select('*')
    .eq('visibility', 'public')
    .not('user_id', 'is', null); // examples come from the server, via the provider's props
  const [mineRes, othersRes, reactionsRes] = await Promise.all([
    userId ? supabase.from('mistakes').select('*').eq('user_id', userId) : NOTHING,
    (userId ? others.neq('user_id', userId) : others)
      .order('created_at', { ascending: false })
      .limit(FEED_LIMIT),
    userId ? supabase.from('reactions').select('mistake_id, reaction').eq('user_id', userId) : NOTHING,
  ]);
  if (mineRes.error) throw mineRes.error;
  if (othersRes.error) throw othersRes.error;
  if (reactionsRes.error) throw reactionsRes.error;

  const mine = (mineRes.data as MistakeRow[]).map((r) => rowToMistake(r, userId));
  const otherRows = othersRes.data as MistakeRow[];

  // Authors' profiles and reaction counts don't depend on each other, so ask for both at once.
  const ids = [...mine.map((m) => m.id), ...otherRows.map((r) => r.id), ...examples.map((m) => m.id)];
  const [authors, countsRes] = await Promise.all([
    fetchAuthorProfiles(otherRows).catch((error) => {
      logError('load authors’ profiles', error);
      return new Map<string, AuthorProfile>();
    }),
    supabase.rpc('reaction_counts', { mistake_ids: ids }),
  ]);
  if (countsRes.error) throw countsRes.error;

  const othersList = otherRows.map((r) => {
    const mistake = rowToMistake(r, userId);
    const author = r.user_id && mistake.author.trim() ? authors.get(r.user_id) : undefined;
    return author ? { ...mistake, authorProfile: author } : mistake;
  });

  const reactions: MyReactions = {};
  for (const { mistake_id, reaction } of reactionsRes.data as {
    mistake_id: string;
    reaction: ReactionId;
  }[]) {
    (reactions[mistake_id] ??= []).push(reaction);
  }

  // Keep other people's reactions only; the visitor's own are added on top when counting.
  const counts: ReactionCounts = {};
  for (const { mistake_id, reaction, total } of countsRes.data as {
    mistake_id: string;
    reaction: ReactionId;
    total: number;
  }[]) {
    const own = reactions[mistake_id]?.includes(reaction) ? 1 : 0;
    (counts[mistake_id] ??= {})[reaction] = Math.max(0, Number(total) - own);
  }

  return { mine, others: othersList, reactions, counts };
}

interface MistakesContextValue {
  /**
   * False until saved data has been loaded (from the database or the device). Loading starts
   * when a component first asks for it (see useMistakes()).
   */
  ready: boolean;
  /** Starts loading, if it hasn't already. useMistakes() calls this unless told to wait. */
  request: () => void;
  mine: Mistake[];
  publicFeed: Mistake[];
  getMine: (id: string) => Mistake | undefined;
  /** Any entry the visitor can open: their own (public or private) or a public one. */
  getMistake: (id: string) => Mistake | undefined;
  addMistake: (input: MistakeInput) => Mistake;
  updateMistake: (id: string, input: MistakeInput) => void;
  setVisibility: (id: string, visibility: Visibility) => void;
  /**
   * Removes an entry from view straight away and deletes it for real a few seconds later (or
   * when the page is closed). Returns a function that brings it back.
   */
  deleteMistake: (id: string) => () => void;
  hasReaction: (id: string, reaction: ReactionId) => boolean;
  toggleReaction: (id: string, reaction: ReactionId) => void;
  reactionCount: (mistake: Mistake, reaction: ReactionId) => number;
  /** Loads other people's reaction counts for entries that aren't in the feed (e.g. on a profile). */
  loadCounts: (mistakes: Mistake[]) => void;
  /** Shorthands for the "been there" reaction shown on cards. */
  hasReacted: (id: string) => boolean;
  toggleBeenThere: (id: string) => void;
  beenThereCount: (mistake: Mistake) => number;
}

const MistakesContext = createContext<MistakesContextValue | null>(null);

export function MistakesProvider({
  children,
  examples,
}: {
  children: ReactNode;
  /** The site's example entries, loaded on the server (see ./examples.ts). */
  examples: Mistake[];
}) {
  const auth = useAuth();
  const [ready, setReady] = useState(false);
  /** True once a component has asked for the data. */
  const [wanted, setWanted] = useState(false);
  const request = useCallback(() => setWanted(true), []);
  /** 'remote' once the database has loaded; 'local' when using device storage. */
  const [mode, setMode] = useState<'remote' | 'local'>('local');
  const [mine, setMine] = useState<Mistake[]>([]);
  const [others, setOthers] = useState<Mistake[]>([]);
  const [reactions, setReactions] = useState<MyReactions>({});
  const [counts, setCounts] = useState<ReactionCounts>({});
  /** The user id the data on screen belongs to (null for a guest). */
  const userIdRef = useRef<string | null>(null);
  /** Who the loaded data was loaded for: undefined until loaded, null for a guest. */
  const loadedFor = useRef<string | null | undefined>(undefined);
  const loggedIn = !!auth.user;
  /** Entries deleted but not yet gone, so they can be undone. Hidden from every list. */
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());
  const pendingDeletes = useRef(new Map<string, number>());

  const applyRemote = useCallback((data: RemoteData) => {
    setMine(data.mine);
    setOthers(data.others);
    setReactions(data.reactions);
    setCounts(data.counts);
  }, []);

  /** After a failed write, logs it and reloads from the database so the screen shows the truth. */
  const resync = useCallback(
    (action: string, error: unknown) => {
      logError(action, error);
      const userId = userIdRef.current;
      fetchRemote(examples, userId)
        .then((data) => data && userIdRef.current === userId && applyRemote(data))
        .catch((e) => logError('reload data', e));
    },
    [applyRemote, examples],
  );

  useEffect(() => {
    if (!wanted) return;
    let cancelled = false;
    const loadFromDevice = () => {
      setMode('local');
      setMine(loadLocalMine());
      setReactions(loadMyReactions());
    };
    if (!auth.available || auth.failed) {
      loadFromDevice();
      setReady(true);
      return;
    }
    // Wait until we know who the visitor is.
    if (!auth.ready) return;
    const userId = auth.userId;
    if (loadedFor.current === null && userId && !loggedIn) {
      // A guest's first reaction or report has just signed them in anonymously. A brand-new
      // anonymous user has nothing else to load, so keep what's on screen.
      loadedFor.current = userId;
      userIdRef.current = userId;
      return;
    }
    if (!userId && hasLocalDataToUpload()) {
      // An earlier version kept entries on this device: sign in so they can be uploaded. The
      // new session brings us back here with an id.
      ensureSignedIn().catch((error) => {
        if (cancelled) return;
        logError('reach the database, so saving to this device only', error);
        loadFromDevice();
        setReady(true);
      });
      return () => {
        cancelled = true;
      };
    }
    userIdRef.current = userId;
    fetchRemote(examples, userId)
      .then((data) => {
        if (cancelled) return;
        if (data) {
          applyRemote(data);
          setMode('remote');
          loadedFor.current = userId;
        } else {
          loadFromDevice();
        }
      })
      .catch((error) => {
        if (cancelled) return;
        logError('reach the database, so saving to this device only', error);
        loadFromDevice();
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [wanted, applyRemote, examples, auth.available, auth.failed, auth.ready, auth.userId, loggedIn]);

  // Device storage is only written in local mode; with the database, that's the source of truth.
  useEffect(() => {
    if (ready && mode === 'local') writeJSON(MINE_KEY, mine);
  }, [ready, mode, mine]);

  useEffect(() => {
    if (ready && mode === 'local') saveMyReactions(reactions);
  }, [ready, mode, reactions]);

  const remote = mode === 'remote' ? getSupabase() : null;

  /** Ids whose counts have been asked for by loadCounts, so each is only fetched once. */
  const requestedCounts = useRef(new Set<string>());
  const loadCounts = useCallback(
    (list: Mistake[]) => {
      if (!remote) return;
      const ids = list.map((m) => m.id).filter((id) => !(id in counts) && !requestedCounts.current.has(id));
      if (!ids.length) return;
      for (const id of ids) requestedCounts.current.add(id);
      remote.rpc('reaction_counts', { mistake_ids: ids }).then(({ data, error }) => {
        if (error) {
          logError('load reaction counts', error);
          return;
        }
        const found: ReactionCounts = {};
        for (const id of ids) found[id] = {};
        for (const { mistake_id, reaction, total } of data as {
          mistake_id: string;
          reaction: ReactionId;
          total: number;
        }[]) {
          const own = reactions[mistake_id]?.includes(reaction) ? 1 : 0;
          found[mistake_id][reaction] = Math.max(0, Number(total) - own);
        }
        setCounts((prev) => ({ ...found, ...prev }));
      });
    },
    [remote, counts, reactions],
  );

  const addMistake = useCallback(
    (input: MistakeInput) => {
      const mistake: Mistake = {
        ...clean(input),
        id: makeId(),
        createdAt: new Date().toISOString(),
        baseBeenThere: 0,
        mine: true,
      };
      setMine((prev) => [mistake, ...prev]);
      remote
        ?.from('mistakes')
        .insert({ id: mistake.id, created_at: mistake.createdAt, ...inputToRow(mistake) })
        .then(({ error }) => error && resync('save your mistake', error));
      return mistake;
    },
    [remote, resync],
  );

  const updateMistake = useCallback(
    (id: string, input: MistakeInput) => {
      const cleaned = clean(input);
      setMine((prev) => prev.map((m) => (m.id === id ? { ...m, ...cleaned } : m)));
      remote
        ?.from('mistakes')
        .update(inputToRow(cleaned))
        .eq('id', id)
        .then(({ error }) => error && resync('update your mistake', error));
    },
    [remote, resync],
  );

  const setVisibility = useCallback(
    (id: string, visibility: Visibility) => {
      setMine((prev) => prev.map((m) => (m.id === id ? { ...m, visibility } : m)));
      remote
        ?.from('mistakes')
        .update({ visibility })
        .eq('id', id)
        .then(({ error }) => error && resync('change who can see your mistake', error));
    },
    [remote, resync],
  );

  /** Deletes an entry for real. */
  const commitDelete = useCallback(
    (id: string) => {
      window.clearTimeout(pendingDeletes.current.get(id));
      pendingDeletes.current.delete(id);
      setMine((prev) => prev.filter((m) => m.id !== id));
      setHidden((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      remote
        ?.from('mistakes')
        .delete()
        .eq('id', id)
        .then(({ error }) => error && resync('delete your mistake', error));
    },
    [remote, resync],
  );

  // The latest commitDelete, for timers and the pagehide listener.
  const commitRef = useRef(commitDelete);
  useEffect(() => {
    commitRef.current = commitDelete;
  }, [commitDelete]);

  // Leaving the site finishes any deletes still waiting, so they don't come back next visit.
  useEffect(() => {
    const flush = () => {
      for (const id of [...pendingDeletes.current.keys()]) commitRef.current(id);
    };
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, []);

  const deleteMistake = useCallback(
    (id: string) => {
      const entry = mine.find((m) => m.id === id);
      setHidden((prev) => new Set(prev).add(id));
      window.clearTimeout(pendingDeletes.current.get(id));
      pendingDeletes.current.set(
        id,
        window.setTimeout(() => commitRef.current(id), UNDO_MS),
      );
      return () => {
        if (pendingDeletes.current.has(id)) {
          window.clearTimeout(pendingDeletes.current.get(id));
          pendingDeletes.current.delete(id);
          setHidden((prev) => {
            const next = new Set(prev);
            next.delete(id);
            return next;
          });
          return;
        }
        // Already deleted (the Undo button was held open past the wait): save it again.
        if (!entry) return;
        setMine((prev) => (prev.some((m) => m.id === id) ? prev : [entry, ...prev]));
        remote
          ?.from('mistakes')
          .insert({ id: entry.id, created_at: entry.createdAt, ...inputToRow(entry) })
          .then(({ error }) => error && resync('bring back your mistake', error));
      };
    },
    [mine, remote, resync],
  );

  const toggleReaction = useCallback(
    (id: string, reaction: ReactionId) => {
      const had = reactions[id]?.includes(reaction) ?? false;
      setReactions((prev) => toggleReactionIn(prev, id, reaction));
      if (!remote) return;
      // A guest's first reaction signs them in anonymously, so it has someone to belong to.
      ensureUserId(remote)
        .then(() =>
          had
            ? remote.from('reactions').delete().match({ mistake_id: id, reaction })
            : remote.from('reactions').upsert({ mistake_id: id, reaction }, { ignoreDuplicates: true }),
        )
        .then(({ error }) => {
          if (error) throw error;
        })
        .catch((error) => resync('save your reaction', error));
    },
    [reactions, remote, resync],
  );

  const value = useMemo<MistakesContextValue>(() => {
    const has = (id: string, reaction: ReactionId) => reactions[id]?.includes(reaction) ?? false;
    const count = (m: Mistake, reaction: ReactionId) =>
      baseReactionCount(m, reaction) +
      (counts[m.id]?.[reaction] ?? 0) +
      (has(m.id, reaction) ? 1 : 0);
    const ownProfile = auth.publicProfile;
    const ownAuthor: AuthorProfile | undefined =
      ownProfile && ownProfile.isPublic && ownProfile.showEntries
        ? { username: ownProfile.username, avatarUrl: avatarSrc(ownProfile) }
        : undefined;
    // The visitor's own entries follow their profile as they edit it.
    const withAuthor = (m: Mistake): Mistake =>
      ownAuthor && m.visibility === 'public' && m.author.trim() ? { ...m, authorProfile: ownAuthor } : m;
    const sortedMine = mine
      .filter((m) => !hidden.has(m.id))
      .sort(byNewest)
      .map(withAuthor);
    return {
      ready,
      request,
      mine: sortedMine,
      publicFeed: [
        ...sortedMine.filter((m) => m.visibility === 'public'),
        ...others,
        ...examples,
      ].sort(byNewest),
      getMine: (id) => sortedMine.find((m) => m.id === id),
      getMistake: (id) =>
        sortedMine.find((m) => m.id === id) ??
        others.find((m) => m.id === id) ??
        examples.find((m) => m.id === id),
      addMistake,
      updateMistake,
      setVisibility,
      deleteMistake,
      hasReaction: has,
      toggleReaction,
      reactionCount: count,
      loadCounts,
      hasReacted: (id) => has(id, 'been-there'),
      toggleBeenThere: (id) => toggleReaction(id, 'been-there'),
      beenThereCount: (m) => count(m, 'been-there'),
    };
  }, [
    ready,
    request,
    examples,
    mine,
    hidden,
    others,
    reactions,
    counts,
    addMistake,
    updateMistake,
    setVisibility,
    deleteMistake,
    toggleReaction,
    loadCounts,
    auth.publicProfile,
  ]);

  return <MistakesContext.Provider value={value}>{children}</MistakesContext.Provider>;
}

/**
 * The visitor's entries, the public feed and reactions. Using it starts loading them; pass
 * `defer: true` to hold off until you call `request()` (e.g. the header's search, which only
 * needs them once it's opened).
 */
export function useMistakes(options?: { defer?: boolean }): MistakesContextValue {
  const ctx = useContext(MistakesContext);
  if (!ctx) throw new Error('useMistakes must be used inside <MistakesProvider>');
  const defer = options?.defer ?? false;
  const { request } = ctx;
  useEffect(() => {
    if (!defer) request();
  }, [defer, request]);
  return ctx;
}
