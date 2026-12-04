import type { StyleId } from './quiz';

/**
 * "Test your style" on quiz results: the person names a situation where they tend to slip up,
 * the AI writes a short scenario for their mistake style with three choices, then plays out the
 * one they pick, with ideas for next time. Shared between the panel on the result page
 * (src/app/quiz/[style]/StyleTest.tsx) and the route that talks to Gemini
 * (src/app/api/style-test/route.ts). Nothing in here is ever saved.
 */

/** Longest situation a person can type. */
export const MAX_SITUATION_LENGTH = 80;

/** Ideas to tap instead of typing. */
export const SITUATION_IDEAS = [
  'A work presentation',
  'Cooking for guests',
  'A tricky conversation',
  'A tight deadline',
  'A first day somewhere new',
  'Running late',
];

/**
 * What each choice is, so the result can say so once it's picked.
 * - `habit`: what this style would instinctively do.
 * - `edge`: leaning into the style's growth edge.
 * - `wildcard`: a different approach entirely.
 */
export type ChoiceKind = 'habit' | 'edge' | 'wildcard';

export interface StyleTestChoice {
  kind: ChoiceKind;
  text: string;
}

export interface StyleTestScenario {
  title: string;
  scenario: string;
  /** Three choices, one of each kind, in a shuffled order. */
  choices: StyleTestChoice[];
}

export interface StyleTestOutcome {
  outcome: string;
  /** Two or three short ideas for next time. */
  ideas: string[];
}

/** What the page sends: a new scenario, or what happens after a choice. */
export type StyleTestRequest =
  | { step: 'scenario'; style: StyleId; situation: string }
  | { step: 'outcome'; style: StyleId; situation: string; scenario: StyleTestScenario; choice: number };

/**
 * The route's answer.
 * - `scenario` and `outcome`: the next part of the test.
 * - `unclear`: the situation wasn't something it could write about; `reply` asks for another.
 * - `support`: something sounded serious, so the test stops and points to Lifeline.
 */
export type StyleTestReply =
  | ({ stage: 'scenario' } & StyleTestScenario)
  | ({ stage: 'outcome' } & StyleTestOutcome)
  | { stage: 'unclear' | 'support'; reply: string };

/** Limits on what the scenario can hold, checked on the way out and on the way back in. */
export const SCENARIO_LIMITS = { title: 80, scenario: 700, choice: 160 } as const;

export const STYLE_TEST_SUPPORT_REPLY =
  'That sounds like a lot more than a quick practice scenario should try to handle, so let’s ' +
  'leave the game there. You deserve proper support: Lifeline is free and open 24/7 on ' +
  '13 11 14 (or text 0477 13 11 14). If you’re in danger right now, call 000.';

export function choiceLabel(kind: ChoiceKind, styleName: string): string {
  if (kind === 'habit') return `Classic ${styleName.replace(/^The /, '')} move`;
  if (kind === 'edge') return 'Growth edge move';
  return 'Wildcard';
}
