/**
 * The poster pack: six A4 posters sold as one PDF. The previews in public/posters are small
 * screen-sized images; the print-quality PDF itself must never go in public/ (anyone could
 * download it). Once payments are connected it lives in private storage and is only handed out
 * after a paid checkout.
 */

export interface Poster {
  slug: string;
  /** The big line at the top of the poster. */
  title: string;
  /** The small line at the bottom: what to do next. */
  lesson: string;
}

export const POSTER_PACK = {
  name: 'The Glorious Mistakes poster pack',
  /** Whole Australian dollars, shown as "$4". */
  priceAud: 4,
  pages: 6,
  paper: 'A4',
  fileSize: '1.3 MB',
  path: '/posters',
} as const;

export const POSTERS: Poster[] = [
  { slug: 'reply-all', title: 'You hit reply all.', lesson: 'One short apology. Not a second reply all.' },
  { slug: 'deadline', title: 'The deadline went past.', lesson: 'Say so now. Next time, say so sooner.' },
  {
    slug: 'out-loud',
    title: 'Yes, you said that out loud.',
    lesson: 'Replaying it at 3am will not unsay it. A quiet word tomorrow might.',
  },
  { slug: 'on-mute', title: 'You were on mute.', lesson: 'The brilliant bit can be said twice.' },
  {
    slug: 'their-name',
    title: 'Their name has left the building.',
    lesson: 'Ask again. It beats saying “mate” for a year.',
  },
  { slug: 'final-v3', title: 'Final_v3 was not the final.', lesson: 'Open it before you send it.' },
];

export const posterImage = (slug: string) => `/posters/${slug}.jpg`;

/** Alt text that reads the poster out, since the words are the point. */
export const posterAlt = (p: Poster) => `Poster: “${p.title}” ${p.lesson}`;
