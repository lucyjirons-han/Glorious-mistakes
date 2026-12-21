/**
 * The two plans shown on /pricing. Plus (rehearsals) isn't built yet: the page says it's coming
 * soon and there's no checkout. When it's built, the server limits should read from here (or the
 * `ai_limits` table should match these), so the page never promises more than the code allows.
 */

/** AI replies a day for the lesson finder and "Test your style", for anyone logged in.
 *  Keep in step with `account_daily` in Supabase's `ai_limits` table. */
export const FREE_AI_REPLIES_PER_DAY = 40;

export const PLUS = {
  name: 'Plus',
  monthlyAud: 7,
  yearlyAud: 60,
  /** Rehearsals a calendar month. */
  rehearsalsPerMonth: 20,
  /** Replies from the AI in one rehearsal, after which it wraps up with feedback. */
  repliesPerRehearsal: 20,
} as const;
