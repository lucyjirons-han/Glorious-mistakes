import type { Metadata } from 'next';
import Link from 'next/link';
import { pageMetadata } from '@/lib/site';

export const metadata: Metadata = pageMetadata({
  title: 'Privacy policy',
  description:
    'What Glorious Mistakes collects, how we use it, what we keep in your browser and how to get in touch about your data.',
  path: '/privacy',
});

/** Where privacy questions and account deletion requests go. */
const CONTACT_EMAIL = 'lucyjirons@gmail.com';

/** Bump this whenever the policy changes. */
const LAST_UPDATED = '22 December 2026';

export default function PrivacyPage() {
  return (
    <div className="container page page--narrow privacy">
      <header className="page-header">
        <p className="eyebrow">Privacy policy</p>
        <h1 className="page-header__title">Your stuff-ups, your data</h1>
        <p className="page-header__lead">
          The short version: we collect as little as we can, we never sell it, and your private
          entries stay private. Here&rsquo;s the longer version.
        </p>
      </header>

      <div className="prose">
        <p>
          <em>Last updated {LAST_UPDATED}.</em> Quick answers to common questions are in the{' '}
          <Link href="/faq#faq-privacy">FAQ</Link>.
        </p>

        <h2 id="what-we-collect">What we collect</h2>

        <h3>When you just look around</h3>
        <p>
          Nothing that identifies you. You can read the feed, browse Learn and take the quiz
          without an account. Our analytics count visits without knowing who you are (see{' '}
          <a href="#cookies">Cookies and browser storage</a>).
        </p>

        <h3>When you react or report</h3>
        <p>
          The first time you react to a mistake or report one, your browser gets an anonymous ID
          so we can count your reaction once and remember what you&rsquo;ve reported. We store the
          reaction or report against that ID. It isn&rsquo;t linked to your name or email unless
          you later log in on the same browser.
        </p>

        <h3>When you log in with Google</h3>
        <p>
          Google tells us your name, email address and profile photo. We keep your first and last
          name and email privately in your account. They&rsquo;re never shown on your entries or
          your profile. We never see your Google password.
        </p>

        <h3>When you buy the poster pack</h3>
        <p>
          You pay on Stripe&rsquo;s checkout page, not ours. Stripe collects your email address,
          name, card or other payment details and billing country to take the payment and send
          your receipt. We never see your full card number.
        </p>
        <p>
          We don&rsquo;t save anything about your purchase in our own database, and it isn&rsquo;t
          linked to your Glorious Mistakes account. Stripe keeps the record of the payment, which we
          can see in our Stripe account: your name, email address, the amount and the date. Your
          download page&rsquo;s link includes an order reference that lets you download the posters
          again, so keep it to yourself.
        </p>

        <h3>When you subscribe to Plus</h3>
        <p>
          You pay on Stripe&rsquo;s checkout page too, and Stripe collects the same details to take
          each payment and send your receipts. This time it is linked to your account: we keep the
          Stripe customer and subscription references and the date your Plus ends (if you&rsquo;ve
          cancelled), so we know you&rsquo;re on Plus. We can see your subscription and its
          payments in our Stripe account. You can cancel, change your card or get invoices through
          Stripe from <Link href="/settings#plan">Settings</Link>.
        </p>

        <h3>What you choose to add</h3>
        <ul>
          <li>
            <strong>Mistakes you log:</strong> the title, what happened, the lesson, category,
            cringe level, the display name you type (or none, for &ldquo;Anonymous&rdquo;) and
            whether it&rsquo;s private or shared.
          </li>
          <li>
            <strong>A public profile, if you make one:</strong> your username, bio, photo and
            social handles, plus whether to show your quiz style.
          </li>
          <li>
            <strong>Quiz results:</strong> if you&rsquo;re logged in, each result is saved to your
            account. If not, only your latest result is kept, on your device.
          </li>
          <li>
            <strong>The newsletter, if you sign up:</strong> your first name and email address.
          </li>
          <li>
            <strong>The lesson finder chat, if you use it:</strong> what you type is sent to
            Google&rsquo;s Gemini AI service to write the replies. We don&rsquo;t store the chat,
            and it isn&rsquo;t linked to your account. Please leave out names and private details.
          </li>
          <li>
            <strong>&ldquo;Test your style&rdquo; on quiz results, if you use it:</strong> the
            situation you type, your mistake style and the scenario so far are sent to
            Google&rsquo;s Gemini AI service to write the scenario and what happens next. We
            don&rsquo;t store any of it, and it isn&rsquo;t linked to your account.
          </li>
          <li>
            <strong>Rehearsals, if you&rsquo;re on Plus:</strong> the mistake you&rsquo;re
            rehearsing, the scene you set and what you type are sent to Google&rsquo;s Gemini AI
            service so it can play the other person and give feedback. We don&rsquo;t store the
            conversation. We keep your plan, and a count of the rehearsals you start and the
            replies in each, so we can keep to the monthly limits.
          </li>
          <li>
            <strong>How many times you use those AI features each day:</strong> just a count, so we
            can keep to a daily limit. If you&rsquo;re logged in, it&rsquo;s kept with your account.
            If not, it&rsquo;s kept with a scrambled version of your IP address that changes daily,
            never the address itself. Old counts are deleted when a new day&rsquo;s counting starts.
          </li>
        </ul>

        <h2 id="how-we-use-it">How we use it</h2>
        <ul>
          <li>To run the site: save your entries, show the ones you share, count reactions and keep you logged in.</li>
          <li>To keep the community kind: we look at reported entries and profiles, and may hide or remove ones that break the <Link href="/guidelines">Community guidelines</Link>.</li>
          <li>To sell the poster pack: take the payment (through Stripe), let you download it, and help if something goes wrong with your order.</li>
          <li>To run Plus: take the payments (through Stripe), give you rehearsals while you&rsquo;re subscribed, and help with billing questions.</li>
          <li>To send the newsletter, if you&rsquo;ve asked for it. Every issue will have a one-click unsubscribe link.</li>
          <li>To work out what&rsquo;s useful, using visit counts that don&rsquo;t identify anyone.</li>
        </ul>
        <p>
          We don&rsquo;t sell your data, show you ads or share it with anyone for marketing. We
          don&rsquo;t read your private entries, and the database is set up so other visitors
          can&rsquo;t either. Only you can see your private mistakes and your quiz results.
          Anything you share to the feed or your profile is public, so leave out names and details
          that could identify you or anyone else.
        </p>

        <h3>Who helps us run it</h3>
        <p>
          A few services do the heavy lifting, and only get what they need to do their job. Their
          servers may be outside Australia.
        </p>
        <ul>
          <li><strong>Supabase</strong> stores the database (entries, reactions, accounts, profiles, newsletter sign-ups) and uploaded profile photos.</li>
          <li><strong>Vercel</strong> hosts the website.</li>
          <li><strong>Google</strong> handles logging in, and its Gemini AI service writes the lesson finder&rsquo;s replies, the &ldquo;Test your style&rdquo; scenarios and the other side of Plus rehearsals.</li>
          <li><strong>Stripe</strong> takes payments for the poster pack and Plus and emails receipts. It handles your payment details under its own privacy policy.</li>
          <li><strong>Umami</strong> counts page visits, without cookies or personal data.</li>
        </ul>
        <p>
          When the newsletter starts, it will go out through a mailing-list service, and
          we&rsquo;ll add it here.
        </p>

        <h3>How long we keep it</h3>
        <p>
          For as long as you have an account, or until you delete it. You can edit or delete any
          entry from <Link href="/mine">My mistakes</Link>, delete your profile from{' '}
          <Link href="/profile">Your profile</Link>, remove saved results on your{' '}
          <Link href="/quiz">quiz</Link> result page and turn the newsletter off in{' '}
          <Link href="/settings">Settings</Link>. To delete your whole account and
          everything in it in one go, use Delete your account at the bottom of{' '}
          <Link href="/settings">Settings</Link>. It&rsquo;s gone straight away, for good.
        </p>
        <p>
          Poster pack and Plus payment records are kept by Stripe, so deleting your account
          doesn&rsquo;t remove them. Payment records have to be kept for several years for tax and
          financial reasons. If you pay for Plus, cancel it before deleting your account.
        </p>

        <h2 id="cookies">Cookies and browser storage</h2>
        <p>
          We don&rsquo;t use advertising or tracking cookies, and our analytics don&rsquo;t use
          cookies at all, so there&rsquo;s no cookie banner. We do keep a few things in your
          browser&rsquo;s own storage to make the site work:
        </p>
        <ul>
          <li>Your login, so you stay logged in (or your anonymous ID, if you&rsquo;ve reacted without logging in).</li>
          <li>Your light or dark mode choice.</li>
          <li>A draft of a mistake you&rsquo;re writing, so you don&rsquo;t lose it while you log in.</li>
          <li>Which entries you&rsquo;ve reacted to or reported, and your latest quiz result if you&rsquo;re not logged in.</li>
        </ul>
        <p>
          Clearing your browsing data removes all of this. If you&rsquo;re logged in, your entries
          are safe in your account. Google may set its own cookies while you log in, and Stripe
          may on its checkout page; those are covered by their own privacy policies.
        </p>

        <h2 id="your-rights">Your choices</h2>
        <p>
          You can ask to see the personal information we hold about you, correct it or have it
          deleted. Most of it you can change or delete yourself in{' '}
          <Link href="/settings">Settings</Link> and <Link href="/profile">Your profile</Link>.
          For anything else, get in touch.
        </p>

        <h2 id="contact">Contact us</h2>
        <p>
          Questions, worries or a request about your data? Email{' '}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> and we&rsquo;ll get back to you
          as soon as we can.
        </p>
        <p>
          If we change this policy, we&rsquo;ll update it here and change the date at the top.
          For big changes, we&rsquo;ll let you know on the site.
        </p>
      </div>
    </div>
  );
}
