/**
 * The two plans shown on /pricing. Plus can't be bought yet: admins give it out from the admin
 * page's People tab. The real limits are in Supabase's `ai_limits` table (rehearsals_monthly,
 * replies_per_rehearsal), so keep these numbers in step with it.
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
