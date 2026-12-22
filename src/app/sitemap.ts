import type { MetadataRoute } from 'next';
import { getArticles } from '@/lib/learn';
import { getExampleMistakes } from '@/lib/examples';
import { getSitemapLinks } from '@/lib/mistakes-server';
import { profileHref } from '@/lib/profiles';
import { STYLE_IDS, styleHref } from '@/lib/quiz';
import { SITE_URL } from '@/lib/site';

/** Rebuilt at most this often, so newly shared entries and profiles are listed within the hour. */
export const revalidate = 3600;

/**
 * The sitemap at /sitemap.xml. Learn articles, publicly shared entries and public profiles are
 * added automatically. /mine and /log are left out on purpose: they're personal pages marked
 * noindex.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [articles, examples, shared] = await Promise.all([getArticles(), getExampleMistakes(), getSitemapLinks()]);

  const pages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/feed`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${SITE_URL}/learn`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/quiz`, changeFrequency: 'monthly', priority: 0.7 },
    ...STYLE_IDS.map((id) => ({
      url: `${SITE_URL}${styleHref(id)}`,
      changeFrequency: 'monthly' as const,
      priority: 0.5,
    })),
    { url: `${SITE_URL}/pricing`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${SITE_URL}/posters`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${SITE_URL}/faq`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${SITE_URL}/about`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/guidelines`, changeFrequency: 'yearly', priority: 0.4 },
    { url: `${SITE_URL}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE_URL}/terms`, changeFrequency: 'yearly', priority: 0.3 },
  ];

  const articlePages: MetadataRoute.Sitemap = articles.map((a) => ({
    url: `${SITE_URL}/learn/${a.slug}`,
    lastModified: a.updated ?? a.published,
    changeFrequency: 'monthly',
    priority: 0.7,
  }));

  const mistakePages: MetadataRoute.Sitemap = examples.map((m) => ({
    url: `${SITE_URL}/mistakes/${encodeURIComponent(m.id)}`,
    changeFrequency: 'yearly',
    priority: 0.3,
  }));

  const sharedPages: MetadataRoute.Sitemap = shared.entries.map((m) => ({
    url: `${SITE_URL}/mistakes/${encodeURIComponent(m.id)}`,
    lastModified: m.createdAt,
    changeFrequency: 'yearly',
    priority: 0.4,
  }));

  const profilePages: MetadataRoute.Sitemap = shared.profiles.map((p) => ({
    url: `${SITE_URL}${profileHref(p.username)}`,
    changeFrequency: 'weekly',
    priority: 0.3,
  }));

  return [...pages, ...articlePages, ...mistakePages, ...sharedPages, ...profilePages];
}
