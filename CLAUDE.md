# Glorious Mistakes: working notes

A Next.js 16 (App Router) + React 19 + TypeScript site where people log mistakes and the lessons
they taught. [README.md](README.md) covers setup, pages, Learn articles, SEO, data storage,
illustrations and the design tokens. This file holds the conventions and gotchas that only live
in the code.

## Workflow

- Commit and push straight to `main`. No branches or pull requests unless asked.
- There are no tests yet. Before committing, run `npm run typecheck`, and run `npm run build` for
  anything touching routing, metadata or server/client boundaries.
- Check UI changes in the browser in **both light and dark mode**, and at phone width.
- Write copy in Australian English ("favourite", "colour", "stuff-up"), in a warm, light tone.

## Data and the backend (Supabase)

- Entries, reactions and reports live in Supabase (an anonymous sign-in per browser once it
  reacts or reports, or a Google account once someone logs in), via
  `src/lib/store.tsx` and the helpers in `src/lib/community.ts`. The public feed is padded with
  example entries: `mistakes` rows with no owner, loaded on the server by
  `getExampleMistakes()` in `src/lib/examples.ts` and passed to `MistakesProvider`.
  `SEED_MISTAKES` in `src/lib/seed.ts` is only the fallback when Supabase is unavailable.
- Visitors read as signed-out guests and are signed in anonymously only when they first act
  (`ensureSignedIn()` in `src/lib/supabase.ts`); row level security does the access control, so
  never add a policy that lets people change rows that aren't theirs. Schema changes go in
  `supabase/migrations` as well as being applied to the project. With no env vars, or if
  Supabase can't be reached, the store falls back to `localStorage`.
- `ready` is false until the database (or device storage) has been read. Anything that depends on the visitor's own
  entries must wait for it. Seed content doesn't need to.
- The newsletter route (`src/app/api/newsletter/route.ts`) saves sign-ups to Supabase's
  `newsletter_signups` table through the `subscribe_newsletter` function, a stopgap until a
  mailing-list provider is connected. Visitors can add to the list but never read it (only admins can); keep it
  that way. Never log email addresses.
- `/admin` (see the README) works through admin-only RLS policies keyed on `public.is_admin()`,
  never a secret key. New tables the admin should manage need an "Admins can manage …"
  policy, the grants, and an entry in `RESOURCES` in `src/lib/admin.ts`.
- **Accounts:** visitors can log in with Google (`src/lib/auth.tsx`, `useAuth()`); see the
  README's Accounts section. Logging in upgrades the anonymous user with `linkIdentity`, so
  their user id stays the same. Anything tied to "the visitor" should use `useAuth().userId`
  (anonymous or not) and wait for `ready`; it stays null for guests who haven't acted yet.
  Logged-in-only UI checks `useAuth().user`.
- **Keep Supabase lazy.** The library is only downloaded through `loadSupabase()`; never import
  `@supabase/supabase-js` itself (other than `import type`) in client code, or it lands in every
  page's bundle. `getSupabase()` is only for code that runs once someone is logged in. Writes
  for guests go through `ensureSignedIn()`. `useMistakes()` starts loading the feed; components
  on every page (like the header search) pass `{ defer: true }` and call `request()` when needed.
- Admins log in with Google too; `/admin` and the account menu's Admin link check
  `useAuth().isAdmin`, but row level security is what actually protects the data.
- When a mailing-list provider or pricing arrives, update the FAQ answers in
  `src/app/faq/questions.ts`. Several say the site is free and logging in is only needed to log
  a mistake.
- **Public profiles** (`public_profiles`, `src/lib/profiles.ts`) are separate from `profiles`,
  which holds private first and last names: never show those on a profile or entry. Anonymous
  entries (blank display name) must never link to or appear on a profile. Social links are saved
  as handles and turned into links by `SOCIAL_PLATFORMS`, never stored as free URLs, and avatar
  addresses are limited by a database check to Google's photo servers and the person's own
  `avatars/<user id>/` folder. Postgres regexes allow repeat counts up to 255 only (`{1,255}`).
- **Quiz results** (`quiz_results`) are private to their owner. The only public view is the
  opt-in profile badge: `profile_quiz_style()` returns just the latest style, and only when the
  profile is public and `show_quiz_style` is on. Don't add policies that expose the table.
- **The lesson finder** (chat on `/log`, `src/app/api/lesson-chat/route.ts`) uses Gemini with
  the server-only `GEMINI_API_KEY`: never a `NEXT_PUBLIC_` key, never store chats or log message
  text. It only fills the form. If what's sent or who it goes to changes, update the privacy
  policy and the FAQ's lesson finder answer. **Test your style** on quiz results
  (`src/app/api/style-test/route.ts`) follows the same rules; both share `src/lib/gemini.ts`.
  Any new AI route must call `checkAllowance()` (`src/lib/ai-allowance.ts`) just before Gemini: it
  applies the daily guest, logged-in and site-wide limits kept in Supabase's `ai_limits` table.
  The one exception is Plus rehearsals (`src/app/api/rehearse/route.ts`), which call
  `checkRehearsalAllowance()` instead so they have their own monthly limits.
- **Plans:** Free and Plus (see the README). Plus lives in `subscriptions`, which nobody can write
  through the API: admins set it with `admin_set_plan` (People tab), and Stripe's webhook
  (`src/app/api/plus/webhook/route.ts`) through `stripe_set_subscription()`, which only the
  service role can call. Never log Stripe customer details, only ids and error codes. Check someone's plan on the server (`plan_for()` in SQL), never trust the page. Prices and
  caps shown on `/pricing` come from `src/lib/plans.ts` and must match `ai_limits`.
- **Logging a mistake needs a Google login.** Anonymous visitors can still fill in `/log`:
  the form keeps a draft on the device, and submitting saves it as a pending entry, sends them
  to Google, and saves it when they're back logged in (within the hour; `src/lib/drafts.ts`).
  The "Logged-in owners can add mistakes" policy rejects inserts from anonymous sessions. Reading, reacting, reporting and editing older anonymous entries stay open. With no
  Supabase (device-storage fallback) logging is still allowed, since nobody can log in.

## Conventions

**Metadata.** Every page builds its metadata with `pageMetadata({ title, description, path })`
from `src/lib/site.ts` (add `noindex: true` for personal pages). Don't hand-write Open Graph tags.

**Icons.** Use `Icon` or `IconBadge` from `src/components/Icon.tsx`, never a raw `lucide-react`
component. They set `aria-hidden`, stroke width and sizes. Use icons instead of emoji in the UI.

**Colours.** Use the theme tokens (`--c-text`, `--c-muted`, `--c-surface`, `--c-primary`,
`--c-focus`, `--c-line`…) in CSS, not brand colours or hex values, so dark mode works. Pastel
blocks always carry navy text: add new pastel components to the "Pastel blocks" selector list
near the top of `globals.css`.

**Styles.** Everything is in `src/app/globals.css`, in the numbered sections listed at the top.
Add new rules to the matching section. Class names are BEM-ish (`block__element--modifier`).

**Illustrations.** Wrap paths in `<Illustration viewBox="…">` and colour them with the `.ill-*`
classes. The README describes the drawing style.

**Scroll animations.** `RevealOnScroll` (mounted once in the layout) reads data attributes:
- `data-reveal` on a section: its `data-reveal-stagger` children rise one after another when it
  scrolls into view.
- `data-reveal-stagger` on a container: its children are staggered. Use `revealOffset(n)` from
  `src/lib/reveal.ts` to start counting after items above it.
- `data-reveal-each` on a long list (card grids): each child rises as it reaches the screen.
Only content that starts below the fold is animated, and reduced motion switches it off.

**Client vs server.** Keep pages as server components and put interactivity in a `*View.tsx` or
component marked `'use client'`. `useSearchParams()` needs a `<Suspense>` boundary, and the page
then pre-renders only the fallback, so prefer reading `searchParams` in the server page.

## Accessibility patterns to keep

- Every input has a `<label>`. Hints and errors are linked with `aria-describedby`, invalid fields
  get `aria-invalid`, and on submit, focus moves to the first invalid field.
- Groups of radios use `<fieldset>` + `<legend>`. Toggle buttons use `aria-pressed`.
- Announce results of actions with `useToast()` (a polite live region) rather than new
  `aria-live` regions. For actions that can be taken back (delete, visibility), pass an Undo
  action: `toast(message, { action: { label: 'Undo', onAction } })`. `deleteMistake()` waits
  10 seconds before really deleting and returns the undo function.
- Buttons that repeat on every card get a visually hidden suffix naming the entry, e.g.
  `Edit<span className="sr-only"> “{title}”</span>`.
- Decorative icons and illustrations are hidden from screen readers. Anything that carries
  meaning needs text.
- Use `:focus-visible` outlines with `--c-focus`. Never remove a focus style without replacing it.
- New animations go inside `@media (prefers-reduced-motion: no-preference)`.
