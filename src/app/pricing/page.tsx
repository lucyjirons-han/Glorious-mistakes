import type { Metadata } from 'next';
import { Check, Clock, MessagesSquare, NotebookPen, Users } from 'lucide-react';
import Link from 'next/link';
import { Icon, IconBadge } from '@/components/Icon';
import { PlusAction } from '@/components/PlusAction';
import { FREE_AI_REPLIES_PER_DAY, PLUS } from '@/lib/plans';
import { plusCheckoutConfigured } from '@/lib/plus-server';
import { stripeTestMode } from '@/lib/stripe-server';
import { pageMetadata } from '@/lib/site';

export const metadata: Metadata = pageMetadata({
  title: 'Pricing',
  description:
    'Logging mistakes is free, with AI help to draft them. Plus lets you rehearse the awkward follow-up conversation with an AI playing your boss, client or colleague.',
  path: '/pricing',
});

const FREE_FEATURES = [
  'Read the feed, react and take the quiz',
  'Log your mistakes and the lessons they taught you',
  `AI help to draft your entries, up to ${FREE_AI_REPLIES_PER_DAY} replies a day`,
  'Keep entries private or share them, your call',
];

const PLUS_FEATURES = [
  'Everything in Free',
  'Rehearse the follow-up conversation after any mistake you log',
  `${PLUS.rehearsalsPerMonth} rehearsals a month, each up to ${PLUS.repliesPerRehearsal} replies`,
  'Friendly feedback at the end of each go',
];

const STEPS = [
  {
    icon: NotebookPen,
    title: 'Log the mistake',
    text: 'Write up what happened and what you learned, with the lesson finder lending a hand.',
  },
  {
    icon: Users,
    title: 'Pick who you’re facing',
    text: 'Your boss, a client, a colleague. Tell us what you need to say and how they’re likely to take it.',
  },
  {
    icon: MessagesSquare,
    title: 'Practise, then try again',
    text: 'The AI plays them, curly questions and all. At the end you get a few pointers, and you can go again.',
  },
];

const EXAMPLES = [
  'The apology to the client whose order went to the wrong address',
  'The “I’m going to miss the deadline” email to your manager',
  'The “I’ve forgotten your name” moment with someone you’ve met five times',
];

export default function PricingPage() {
  const checkoutReady = plusCheckoutConfigured();
  return (
    <div className="container page pricing">
      <header className="page-header">
        <p className="eyebrow">Pricing</p>
        <h1 className="page-header__title">Free to log. A little extra to rehearse.</h1>
        <p className="page-header__lead">
          Logging your mistakes is free and always will be. Plus is for the next bit: practising the awkward
          conversation before you have it for real.
        </p>
      </header>

      <ul className="plans">
        <li className="plan">
          <h2 id="plan-free" className="plan__name">
            Free
          </h2>
          <p className="plan__price">
            <span className="plan__amount">$0</span>
            <span className="plan__unit">forever</span>
          </p>
          <p className="plan__summary">Everything you need to log a stuff-up and find the lesson in it.</p>
          <ul className="plan__features">
            {FREE_FEATURES.map((text) => (
              <li key={text}>
                <Icon icon={Check} size={18} />
                <span>{text}</span>
              </li>
            ))}
          </ul>
          <Link href="/log" className="btn btn--lg plan__action">
            Log a mistake
          </Link>
        </li>

        <li className="plan plan--plus">
          <div className="plan__top">
            <h2 id="plan-plus" className="plan__name">
              {PLUS.name}
            </h2>
            {!checkoutReady && (
              <span className="plan__badge">
                <Icon icon={Clock} size={16} />
                Coming soon
              </span>
            )}
          </div>
          <p className="plan__price">
            <span className="plan__amount">${PLUS.monthlyAud}</span>
            <span className="plan__unit">AUD a month</span>
          </p>
          <p className="plan__summary">
            Or ${PLUS.yearlyAud} a year. For when the mistake is logged and the conversation still has to happen.
          </p>
          <ul className="plan__features">
            {PLUS_FEATURES.map((text) => (
              <li key={text}>
                <Icon icon={Check} size={18} />
                <span>{text}</span>
              </li>
            ))}
          </ul>
          <PlusAction checkoutReady={checkoutReady} testMode={stripeTestMode()} />
        </li>
      </ul>

      <section className="pricing__section" aria-labelledby="how-title" data-reveal data-reveal-stagger>
        <h2 id="how-title" className="section__title">
          How rehearsals work
        </h2>
        <p className="section__lead">Like a dress rehearsal, minus the audience.</p>
        <ol className="rehearsal-steps">
          {STEPS.map((step, i) => (
            <li key={step.title} className="rehearsal-steps__item">
              <IconBadge icon={step.icon} tone="white" />
              <div>
                <h3 className="rehearsal-steps__title">
                  <span className="sr-only">Step {i + 1}: </span>
                  {step.title}
                </h3>
                <p>{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="pricing__section" aria-labelledby="examples-title" data-reveal data-reveal-stagger>
        <h2 id="examples-title" className="section__title">
          Conversations worth a practice run
        </h2>
        <ul className="pricing__examples">
          {EXAMPLES.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      </section>

      <section className="pricing__section" aria-labelledby="limits-title" data-reveal data-reveal-stagger>
        <h2 id="limits-title" className="section__title">
          Why there are limits
        </h2>
        <div className="pricing__limits">
          <p>
            Every AI reply costs us a little, so both plans have fair limits. They&rsquo;re set well above what
            most people use, and they keep the free plan free for everyone.
          </p>
          <p>
            Free AI help tops up every day. Plus rehearsals top up at the start of each month, and a rehearsal
            that reaches its reply limit wraps up with your feedback rather than cutting you off mid-sentence.
          </p>
        </div>
      </section>
    </div>
  );
}
