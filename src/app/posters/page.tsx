import type { Metadata } from 'next';
import { Download, FileText, FlaskConical, Printer } from 'lucide-react';
import { Icon, IconBadge } from '@/components/Icon';
import { PosterBuyButton } from '@/components/PosterBuyButton';
import { POSTER_PACK, POSTERS, posterAlt, posterImage } from '@/lib/posters';
import { stripeTestMode } from '@/lib/posters-server';
import { pageMetadata } from '@/lib/site';

export const metadata: Metadata = pageMetadata({
  title: 'Poster pack',
  description:
    'Six A4 posters for the stuff-ups everyone makes at work, from reply all to Final_v3. One printable PDF, $4.',
  path: POSTER_PACK.path,
});

/** The three posters fanned out at the top of the page. */
const FAN = ['reply-all', 'on-mute', 'final-v3'];

const INCLUDED = [
  { icon: FileText, text: `${POSTER_PACK.pages} ${POSTER_PACK.paper} posters in one PDF` },
  { icon: Printer, text: 'Print at home or at work, as often as you like' },
  { icon: Download, text: 'Download straight after paying' },
];

export default function PostersPage() {
  return (
    <div className="container page posters">
      <div className="posters__hero">
        <div className="posters__intro">
          <header className="page-header">
            <p className="eyebrow">Poster pack</p>
            <h1 className="page-header__title">Lessons for the office wall</h1>
            <p className="page-header__lead">
              Six posters for the stuff-ups everyone makes at work. Print them, stick one up near the
              kettle, and let the whole team off the hook.
            </p>
          </header>

          <section className="poster-offer" aria-labelledby="offer-title">
            <h2 id="offer-title" className="sr-only">
              Buy the poster pack
            </h2>
            <p className="poster-offer__price">
              <span className="poster-offer__amount">${POSTER_PACK.priceAud}</span>
              <span className="poster-offer__unit">AUD, one-off</span>
            </p>
            <ul className="poster-offer__list">
              {INCLUDED.map((item) => (
                <li key={item.text}>
                  <IconBadge icon={item.icon} tone="sage" size="sm" />
                  {item.text}
                </li>
              ))}
            </ul>
            {stripeTestMode() && (
              <p className="poster-offer__test">
                <Icon icon={FlaskConical} size={18} />
                <span>
                  <strong>Test mode:</strong> payments aren&rsquo;t real yet, so checkout
                  won&rsquo;t take real cards.
                </span>
              </p>
            )}
            <PosterBuyButton />
            <p className="poster-offer__note">Secure checkout. Your download is ready the moment you&rsquo;ve paid.</p>
          </section>
        </div>

        <div className="posters__fan" aria-hidden="true">
          {FAN.map((slug) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={slug} src={posterImage(slug)} alt="" width={560} height={792} className="posters__fan-item" />
          ))}
        </div>
      </div>

      <section className="posters__section" aria-labelledby="inside-title" data-reveal data-reveal-stagger>
        <h2 id="inside-title" className="section__title">
          What&rsquo;s in the pack
        </h2>
        <p className="section__lead">One stuff-up and one lesson on each, with plenty of white space so they print cleanly.</p>
        <ul className="poster-grid" data-reveal-each>
          {POSTERS.map((p) => (
            <li key={p.slug} className="poster-grid__item">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={posterImage(p.slug)}
                alt={posterAlt(p)}
                width={560}
                height={792}
                loading="lazy"
                className="poster-grid__img"
              />
            </li>
          ))}
        </ul>
      </section>

      <section className="posters__section" aria-labelledby="cta-title" data-reveal data-reveal-stagger>
        <div className="cta-band">
          <h2 id="cta-title" className="cta-band__title">
            Six lessons, four dollars.
          </h2>
          <p>Cheaper than the coffee you&rsquo;ll buy to apologise for the reply all.</p>
          <PosterBuyButton />
        </div>
      </section>
    </div>
  );
}
