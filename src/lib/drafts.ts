import { readJSON, writeJSON } from './community';
import { CATEGORIES } from './constants';
import type { MistakeInput } from './types';

/**
 * A new entry in progress, kept on this device so a refresh, a closed tab or a trip to Google
 * to log in doesn't lose it. Only new entries have drafts; edits save straight to the entry.
 */
const DRAFT_KEY = 'glorious-mistakes:log-draft:v1';

/**
 * An entry a logged-out visitor submitted just before going to log in. It's saved for them
 * when they come back logged in, as long as that's within the hour.
 */
const PENDING_KEY = 'glorious-mistakes:log-pending:v1';
const PENDING_MS = 60 * 60 * 1000;

function remove(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Storage blocked: nothing was saved, so there's nothing to clear.
  }
}

/** Checks something read back from storage really is an entry, since anything could be there. */
function isInput(value: unknown): value is MistakeInput {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    ['title', 'whatHappened', 'lesson', 'author'].every((k) => typeof v[k] === 'string') &&
    CATEGORIES.some((c) => c.id === v.category) &&
    Number.isInteger(v.cringe) &&
    (v.cringe as number) >= 1 &&
    (v.cringe as number) <= 5 &&
    (v.visibility === 'private' || v.visibility === 'public')
  );
}

/** True when there's something worth keeping: any of the written parts. */
export function hasWriting(input: MistakeInput): boolean {
  return [input.title, input.whatHappened, input.lesson].some((t) => t.trim());
}

export function loadDraft(): MistakeInput | null {
  const draft = readJSON<unknown>(DRAFT_KEY, null);
  return isInput(draft) ? draft : null;
}

export function saveDraft(input: MistakeInput) {
  if (hasWriting(input)) writeJSON(DRAFT_KEY, input);
  else remove(DRAFT_KEY);
}

export function clearDraft() {
  remove(DRAFT_KEY);
}

export function savePending(input: MistakeInput) {
  writeJSON(PENDING_KEY, { input, savedAt: Date.now() });
}

/** Whether a submitted entry is waiting for its author to finish logging in. */
export function hasPending(): boolean {
  const pending = readJSON<{ input?: unknown; savedAt?: unknown } | null>(PENDING_KEY, null);
  return (
    !!pending &&
    isInput(pending.input) &&
    typeof pending.savedAt === 'number' &&
    Date.now() - pending.savedAt < PENDING_MS
  );
}

/** Returns the waiting entry (if it's still fresh) and clears it, so it's only saved once. */
export function takePending(): MistakeInput | null {
  const pending = readJSON<{ input?: unknown } | null>(PENDING_KEY, null);
  const fresh = hasPending();
  remove(PENDING_KEY);
  return fresh && pending && isInput(pending.input) ? pending.input : null;
}
