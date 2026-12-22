import type { Metadata } from 'next';
import Link from 'next/link';
import { FREE_AI_REPLIES_PER_DAY, PLUS } from '@/lib/plans';
import { pageMetadata } from '@/lib/site';

export const metadata: Metadata = pageMetadata({
  title: 'Terms of use',
  description:
    'The ground rules for using Glorious Mistakes: your entries, the AI helpers, paying for Plus, cancelling and refunds.',
  path: '/terms',
});

/** Bump this whenever the terms change. */
const LAST_UPDATED = '22 December 2026';

export default function TermsPage() {
  return (
    <div className="container page page--narrow terms">
      <header className="page-header">
        <p className="eyebrow">Terms of use</p>
        <h1 className="page-header__title">The fine print, kept friendly</h1>
        <p className="page-header__lead">
          The short version: be kind, your entries are yours, Plus renews until you cancel, and
          if something goes wrong with a payment, we&rsquo;ll put it right.
        </p>
      </header>

      <div className="prose">
        <p>
          <em>Last updated {LAST_UPDATED}.</em> By using Glorious Mistakes, you agree to these
          terms, our <Link href="/guidelines">community guidelines</Link> and our{' '}
          <Link href="/privacy">privacy policy</Link>. &ldquo;We&rdquo; and &ldquo;us&rdquo; means
          the people who run the site, and &ldquo;you&rdquo; means you.
        </p>

        <h2 id="using-the-site">Using the site</h2>
        <p>
          Anyone can read the feed, react, take the quiz and browse Learn. To log a mistake you
          need to log in with Google. Please keep your account to yourself and let us know if you
          think someone else has used it.
        </p>
        <p>
          Don&rsquo;t try to break the site, get around its limits, scrape it in bulk or use it to
          harass anyone. If someone does, we may remove their entries or close their account.
        </p>

        <h2 id="your-entries">Your entries</h2>
        <p>
          What you write is yours. Private entries are only ever visible to you. When you share an
          entry, you let us show it on the site (in the feed, on your profile and in search) for as
          long as it&rsquo;s shared. Make it private or delete it at any time and it comes down.
        </p>
        <p>
          Shared entries need to follow the{' '}
          <Link href="/guidelines">community guidelines</Link>. In particular, don&rsquo;t name or
          identify other people, or share anything that isn&rsquo;t yours to share. We may hide or
          remove entries that break them.
        </p>

        <h2 id="ai-helpers">The AI helpers</h2>
        <p>
          The lesson finder, Test your style and Plus rehearsals use AI. It&rsquo;s there to help
          you think, not to give professional advice: it can get things wrong or misread a
          situation, so use your own judgement before acting on what it says. That goes double for
          anything about health, money, the law or your job.
        </p>
        <p>
          To keep things fair and affordable, the AI helpers have limits: up to{' '}
          {FREE_AI_REPLIES_PER_DAY} replies a day on Free, and {PLUS.rehearsalsPerMonth} rehearsals a
          month (each up to {PLUS.repliesPerRehearsal} replies) on Plus. If the whole site gets
          very busy, they may pause for a while. Please don&rsquo;t put anything into them you
          wouldn&rsquo;t want processed by our AI provider (see the{' '}
          <Link href="/privacy">privacy policy</Link>).
        </p>

        <h2 id="plus">Plus</h2>
        <p>
          <Link href="/pricing">Plus</Link> costs ${PLUS.monthlyAud} AUD a month or $
          {PLUS.yearlyAud} AUD a year, shown on the pricing page and at checkout before you pay.
          Payments are taken by Stripe; we never see your card details.
        </p>
        <ul>
          <li>
            <strong>It renews automatically.</strong> Each month or year, Stripe charges the same
            card until you cancel. Stripe emails you a receipt each time.
          </li>
          <li>
            <strong>Cancel any time</strong> under Your plan in{' '}
            <Link href="/settings#plan">Settings</Link>. You keep Plus until the end of the month
            or year you&rsquo;ve paid for, then you&rsquo;re back on Free. Nothing you&rsquo;ve
            logged is lost.
          </li>
          <li>
            <strong>Switching</strong> between monthly and yearly, or changing your card, is done
            in the same place.
          </li>
          <li>
            <strong>Price changes:</strong> if we change the price, we&rsquo;ll tell you at least
            30 days before it applies to you, and it only starts from your next renewal, so you
            can cancel first if you&rsquo;d rather.
          </li>
          <li>
            <strong>Changes to Plus:</strong> we may improve or adjust what Plus includes. If we
            ever take away something important or close Plus, we&rsquo;ll refund the unused part
            of what you&rsquo;ve paid.
          </li>
        </ul>

        <h2 id="refunds">Refunds</h2>
        <p>
          Because you can cancel at any time and keep what you&rsquo;ve paid for, we don&rsquo;t
          usually refund part of a month or year if you simply change your mind. But if you were
          charged by mistake, charged after cancelling, or Plus didn&rsquo;t work for you, get in
          touch and we&rsquo;ll sort it out.
        </p>
        <p>
          Nothing in these terms takes away your rights under the Australian Consumer Law. Our
          services come with guarantees that can&rsquo;t be excluded, including that they&rsquo;re
          provided with due care and skill. If they aren&rsquo;t, you may be entitled to a refund
          or to have the problem fixed.
        </p>

        <h2 id="poster-pack">The poster pack</h2>
        <p>
          The <Link href="/posters">poster pack</Link> is a one-off purchase. Print as many copies
          as you like for your home or workplace, but please don&rsquo;t resell it or share the
          file itself. If the download doesn&rsquo;t work, we&rsquo;ll send it another way or
          refund you.
        </p>

        <h2 id="closing-your-account">Closing your account</h2>
        <p>
          You can delete your account whenever you like in{' '}
          <Link href="/settings">Settings</Link>. If you pay for Plus, cancel it first so
          you&rsquo;re not charged again. We may close accounts that seriously or repeatedly break
          these terms or the community guidelines; if that happens to an account paying for Plus,
          we&rsquo;ll refund the unused part.
        </p>

        <h2 id="our-responsibility">Our responsibility</h2>
        <p>
          We work hard to keep the site running and your entries safe, but we can&rsquo;t promise
          it will always be available or free of bugs. Apart from the guarantees you have under the
          Australian Consumer Law, we aren&rsquo;t responsible for decisions you make based on what
          you read here, including anything the AI helpers say.
        </p>

        <h2 id="changes">Changes to these terms</h2>
        <p>
          If we change these terms, we&rsquo;ll update them here and change the date at the top.
          For big changes, especially anything about Plus, we&rsquo;ll let you know on the site or
          by email before they apply.
        </p>
        <p>These terms are governed by the laws of Australia.</p>

        <h2 id="contact">Questions?</h2>
        <p>
          Email us. The address is in our{' '}
          <Link href="/privacy#contact">privacy policy</Link>. We&rsquo;ll get back to you as soon
          as we can.
        </p>
      </div>
    </div>
  );
}
