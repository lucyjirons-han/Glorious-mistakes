import type { Metadata } from 'next';
import type { ComponentType } from 'react';
import { ArrowRight, Hand, HeartHandshake, Laugh, ScanFace, Trophy } from 'lucide-react';
import Link from 'next/link';
import { FeedPreview } from '@/components/FeedPreview';
import { Icon, IconBadge, type Tone } from '@/components/Icon';
import {
  DentedTrophy,
  MicrowaveEgg,
  NotebookScribble,
  PaperPlane,
  WonkyLightbulb,
  type IllustrationProps,
} from '@/components/illustrations';
import { POSTER_PACK, posterImage } from '@/lib/posters';
import { revealOffset } from '@/lib/reveal';

// The title and share tags come from the layout's defaults; this adds the canonical link.
export const metadata: Metadata = { alternates: { canonical: '/' } };

const STEPS: { art: ComponentType<IllustrationProps>; title: string; text: string }[] = [
  {
    art: NotebookScribble,
    title: 'Own the oops',
    text: 'Write down what happened. Headline, story, cringe level. Two minutes, tops.',
  },
  {
    art: WonkyLightbulb,
    title: 'Find the lesson',
    text: 'What did it teach you? Wise, practical or totally ridiculous, it all counts.',
  },
  {
    art: PaperPlane,
    title: 'Keep it or share it',
    text: 'Save it privately, or post it to the feed and collect a few “been there”s.',
  },
];

const VALUES: { icon: typeof Hand; tone: Tone; title: string; text: string }[] = [
  { icon: Trophy, tone: 'lilac', title: 'Celebrate, don’t hide', text: 'Mistakes mean you tried something. That deserves a little party.' },
  { icon: ScanFace, tone: 'sage', title: 'Build a reflection habit', text: 'Two questions: what happened, and what did I take from it?' },
  { icon: HeartHandshake, tone: 'sky', title: 'You’re not alone', text: 'Somewhere out there, someone has done the exact same thing.' },
  { icon: Laugh, tone: 'blush', title: 'Keep it light', text: 'No judgement, no lectures. Just people laughing at themselves together.' },
];

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="hero" aria-labelledby="hero-title">
        <div className="container hero__inner">
          <div className="hero__copy">
            <p className="eyebrow">
              The mistake appreciation society
            </p>
            <h1 id="hero-title" className="hero__title">
              Stuffed it up? <span className="highlight">Glorious.</span>
            </h1>
            <p className="hero__lead">
              Log the mistakes you make and the lessons they leave behind. Keep them private, or
              share them so everyone can see they&rsquo;re not the only one.
            </p>
            <div className="btn-row">
              <Link href="/log" className="btn btn--primary btn--lg">
                Log a mistake
              </Link>
              <Link href="/feed" className="btn btn--secondary btn--lg">
                Browse the feed
              </Link>
            </div>
          </div>

          <div className="hero__art" aria-hidden="true">
            <div className="hero-card hero-card--back">
              <p className="hero-card__tags">
                <span className="tag tag--category card--food">Food &amp; cooking</span>
                <span className="tag tag--cringe">Big yikes</span>
              </p>
              <p className="hero-card__title">Microwaved a boiled egg</p>
              <p className="hero-card__lesson">Eggs are tiny grenades.</p>
            </div>
            <div className="hero-card hero-card--front">
              <p className="hero-card__tags">
                <span className="tag tag--category card--work">Work &amp; career</span>
                <span className="tag tag--cringe">Legendary</span>
              </p>
              <p className="hero-card__title">Said &ldquo;love you, bye&rdquo; to my boss</p>
              <p className="hero-card__lesson">Slow down at the end of calls.</p>
              <p className="hero-card__react">
                <IconBadge icon={Hand} tone="lilac" size="sm" /> Been there · 356
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="section section--tinted" aria-labelledby="how-title">
        <div className="container" data-reveal data-reveal-stagger>
          <h2 id="how-title" className="section__title">
            How it works
          </h2>
          <p className="section__lead">A tiny reflection habit with a big grin.</p>
          <ol className="steps" data-reveal-stagger style={revealOffset(2)}>
            {STEPS.map((step, i) => (
              <li key={step.title} className={`step step--${i + 1}`}>
                <step.art className="step__art" />
                <h3 className="step__title">
                  <span className="sr-only">Step {i + 1}: </span>
                  {step.title}
                </h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Feed preview */}
      <section className="section" aria-labelledby="preview-title">
        <div className="container" data-reveal data-reveal-stagger>
          <div className="section__header">
            <div>
              <h2 id="preview-title" className="section__title">
                Fan favourites
              </h2>
              <p className="section__lead">The mistakes everyone keeps saying &ldquo;been there&rdquo; to.</p>
            </div>
            <Link href="/feed" className="btn btn--ghost">
              See the whole feed <Icon icon={ArrowRight} size={18} />
            </Link>
          </div>
          <FeedPreview />
        </div>
      </section>

      {/* Values */}
      <section className="section section--tinted" aria-labelledby="why-title">
        <div className="container" data-reveal data-reveal-stagger>
          <h2 id="why-title" className="section__title">
            Why celebrate mistakes?
          </h2>
          <div className="values-layout" data-reveal-stagger style={revealOffset(1)}>
            <DentedTrophy className="values-layout__art" />
            <ul className="values" data-reveal-stagger style={revealOffset(2)}>
              {VALUES.map((v) => (
                <li key={v.title} className="value">
                  <IconBadge icon={v.icon} tone={v.tone} size="lg" className="value__icon" />
                  <div>
                    <h3 className="value__title">{v.title}</h3>
                    <p>{v.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Quiz teaser */}
      <section className="section section--tinted" aria-labelledby="quiz-teaser-title">
        <div className="container quiz-teaser" data-reveal data-reveal-stagger>
          <div>
            <h2 id="quiz-teaser-title" className="section__title">
              What&rsquo;s your mistake style?
            </h2>
            <p className="section__lead">
              Seven quick questions about what you do after a stuff-up. Find out your style, what
              it&rsquo;s good at, and where it could grow.
            </p>
          </div>
          <Link href="/quiz" className="btn btn--primary btn--lg">
            Take the quiz
          </Link>
        </div>
      </section>

      {/* CTA */}
      <section className="section" aria-labelledby="cta-title">
        <div className="container" data-reveal data-reveal-stagger>
          <div className="poster-teaser">
            <div className="poster-teaser__thumbs" aria-hidden="true">
              {['reply-all', 'on-mute', 'final-v3'].map((slug) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={slug} src={posterImage(slug)} alt="" width={560} height={792} loading="lazy" />
              ))}
            </div>
            <div>
              <h2 className="section__title">Stick a lesson on the wall</h2>
              <p className="section__lead">
                Six A4 posters for the classic work stuff-ups, from reply all to Final_v3. One PDF, $
                {POSTER_PACK.priceAud}.
              </p>
            </div>
            <Link href={POSTER_PACK.path} className="btn btn--secondary btn--lg">
              See the poster pack
            </Link>
          </div>
          <div className="cta-band cta-band--art">
            <MicrowaveEgg className="cta-band__art" />
            <div className="cta-band__body">
              <h2 id="cta-title" className="cta-band__title">
                Go on. What did you stuff up this week?
              </h2>
              <p>Nobody has to see it but you. Unless you want them to.</p>
              <Link href="/log" className="btn btn--accent btn--lg">
                Log it now
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
