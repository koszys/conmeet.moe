import type { MetadataRoute } from 'next';
import { getConventionsServer } from '@/features/conventions/data/server';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://conmeet.moe').replace(/\/$/, '');

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: 'daily', priority: 1.0 },
    { url: `${SITE_URL}/conventions`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE_URL}/conventions/featured`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${SITE_URL}/conventions/request`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/contact`, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${SITE_URL}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
  ];

  const conventions = await getConventionsServer();
  const conventionRoutes: MetadataRoute.Sitemap = conventions.flatMap((con) => {
    const base = `${SITE_URL}/conventions/${con.slug}`;
    return [
      { url: base, changeFrequency: 'daily', priority: 0.85 },
      { url: `${base}/meetups`, changeFrequency: 'daily', priority: 0.75 },
      { url: `${base}/artist-alley`, changeFrequency: 'daily', priority: 0.75 },
      { url: `${base}/freebies`, changeFrequency: 'daily', priority: 0.75 },
    ];
  });

  return [...staticRoutes, ...conventionRoutes];
}
