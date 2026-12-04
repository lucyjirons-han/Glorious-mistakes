import { CATEGORIES } from './constants';
import type { CategoryId } from './types';

/**
 * The "find the lesson" chat on /log: shared between the chat on the page
 * (src/components/LessonChat.tsx) and the server route that talks to Gemini
 * (src/app/api/lesson-chat/route.ts). Nothing in here is ever saved.
 */

export interface ChatMessage {
  role: 'user' | 'bot';
  text: string;
}

/** What the person is asking the route for: the next reply, or the optional small step. */
export type ChatMode = 'chat' | 'next-step';

export interface LessonSuggestion {
  title: string;
  category: CategoryId;
  lesson: string;
}

/**
 * The route's answer.
 * - `asking`: another question (or a gentle nudge back on topic).
 * - `suggest`: `suggestion` holds a title, category and lesson; the small step is offered next.
 * - `next-step`: `nextStep` holds one small thing to try; the chat is finished.
 * - `support`: something sounded serious, so the exercise stops and points to Lifeline.
 */
export interface ChatReply {
  stage: 'asking' | 'suggest' | 'next-step' | 'support';
  reply: string;
  suggestion?: LessonSuggestion;
  nextStep?: string;
}

/** The chat's first message, shown on the page without asking the AI. */
export const OPENING_QUESTION =
  'Righto, let’s turn this stuff-up into something useful. First up: what happened?';

/** Longest message a person can send. */
export const MAX_MESSAGE_LENGTH = 600;

/**
 * Messages a person can send before the bot must wrap up with its suggestions. The plan is
 * three answers, then yes or no to the small step: about five exchanges in all.
 */
export const MAX_USER_MESSAGES = 6;

export const LIFELINE_PHONE = '13 11 14';

/** Said when the chat stops for someone who seems to be going through something serious. */
export const SUPPORT_REPLY =
  'Thank you for telling me. That sounds like a lot to carry, and it’s more than a quick ' +
  'lesson-finding chat should try to handle, so I’ll stop the exercise here. You deserve ' +
  'proper support: Lifeline is free and open 24/7 on 13 11 14 (or text 0477 13 11 14). If ' +
  'you’re in danger right now, call 000. Your form is still here whenever you want it.';

/**
 * Phrases that stop the chat straight away, before anything goes to the AI. The AI is asked
 * to watch for distress too; this list is the safety net for the clearest signs.
 */
const CRISIS_PATTERNS = [
  /\bsuicid/i,
  /\bkill(ing)? my ?self\b/i,
  /\bend(ing)? (it all|my life)\b/i,
  /\b(want|wanted|wanna) to die\b/i,
  /\bdon'?t want to (be here|live|be alive)\b/i,
  /\bno reason to live\b/i,
  /\bself[- ]?harm/i,
  /\bhurt(ing)? my ?self\b/i,
  /\bcut(ting)? my ?self\b/i,
  /\boverdos/i,
  /\b(abused?|abusive)\b/i,
  /\b(raped?|sexual(ly)? assault)/i,
  /\b(he|she|they) (hits?|hit|beats?|beat) me\b/i,
];

export function soundsLikeCrisis(text: string): boolean {
  const plain = text.replace(/[’‘]/g, "'");
  return CRISIS_PATTERNS.some((pattern) => pattern.test(plain));
}

export function isChatMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (v.role === 'user' || v.role === 'bot') && typeof v.text === 'string';
}

export function categoryList(): string {
  return CATEGORIES.map((c) => `${c.id} (${c.label})`).join(', ');
}
