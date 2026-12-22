import type { ChatMessage } from './lesson-chat';

/**
 * Plus rehearsals (/rehearse): after logging a mistake, practise the follow-up conversation with
 * an AI playing the other person. Shared between the page (src/app/rehearse/RehearseView.tsx)
 * and the route that talks to Gemini (src/app/api/rehearse/route.ts). The conversation is never
 * saved: the database only counts rehearsals and replies (see the plans_and_rehearsals
 * migration).
 */

export const PARTNERS = [
  { id: 'boss', label: 'My boss', role: 'their boss (manager)' },
  { id: 'client', label: 'A client', role: 'a client or customer of theirs' },
  { id: 'colleague', label: 'A colleague', role: 'a colleague they work with' },
  { id: 'someone', label: 'Someone else', role: 'someone they know (a friend, neighbour or acquaintance)' },
] as const;

export const MOODS = [
  { id: 'kind', label: 'Understanding', prompt: 'You are understanding and reasonable, though you still want to know what happened and what happens next.' },
  { id: 'busy', label: 'Busy and distracted', prompt: 'You are busy and a little distracted. You keep things short, and you want the point quickly.' },
  { id: 'tough', label: 'Not happy about it', prompt: 'You are annoyed about the mistake and ask pointed questions, but you stay professional and can be won over by a genuine, clear answer.' },
] as const;

export type PartnerId = (typeof PARTNERS)[number]['id'];
export type MoodId = (typeof MOODS)[number]['id'];

export interface RehearsalSetup {
  partner: PartnerId;
  mood: MoodId;
  /** What the person needs to say, in their words. */
  goal: string;
}

/** The logged mistake the rehearsal follows on from. */
export interface RehearsalMistake {
  title: string;
  whatHappened: string;
  lesson: string;
}

export interface RehearsalFeedback {
  wentWell: string[];
  tryNext: string[];
  /** A stronger way to open, in the person's voice. */
  strongerLine: string;
}

/**
 * The route's answer.
 * - `reply`: the other person's next line.
 * - `feedback`: the rehearsal is over; `feedback` holds the pointers.
 * - `support`: something sounded serious, so the rehearsal stops and points to Lifeline.
 */
export interface RehearsalReply {
  stage: 'reply' | 'feedback' | 'support';
  reply: string;
  feedback?: RehearsalFeedback;
}

export interface RehearsalRequest {
  rehearsalId: string;
  mode: 'reply' | 'feedback';
  setup: RehearsalSetup;
  mistake: RehearsalMistake;
  messages: ChatMessage[];
}

/** Longest message a person can send. */
export const MAX_REHEARSAL_MESSAGE = 600;
export const MAX_GOAL_LENGTH = 300;

/** The caller's plan and this month's rehearsals, from `my_rehearsal_status()`. */
export interface RehearsalStatus {
  plan: 'free' | 'plus';
  used?: number;
  monthly?: number;
  replies?: number;
  /** How they got Plus: from an admin ('manual') or by paying ('stripe'). Null if never. */
  source?: 'manual' | 'stripe' | null;
  /** When Plus ends (or ended); null while it renews or for an admin's grant. */
  endsAt?: string | null;
  /** True once they've paid through Stripe, so they have invoices and a billing page. */
  billing?: boolean;
}

export function isPartnerId(value: unknown): value is PartnerId {
  return PARTNERS.some((p) => p.id === value);
}

export function isMoodId(value: unknown): value is MoodId {
  return MOODS.some((m) => m.id === value);
}
