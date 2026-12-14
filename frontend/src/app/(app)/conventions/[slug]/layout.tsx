import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { ConventionSidebar, formatSlugToTitle, getConventionServer } from '@/features/conventions';
import { Footer } from '@/shared/components/layout/Footer';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const convention = await getConventionServer(slug);
  const conventionName = convention?.name ?? formatSlugToTitle(slug);
  const description = convention?.description || `Explore ${conventionName} on conmeet.moe.`;
  const ogTitle = `${conventionName} | conmeet.moe`;
  const bannerImages = convention?.banner
    ? [{ url: convention.banner, alt: conventionName }]
    : undefined;

  return {
    title: {
      default: conventionName,
      template: `%s | ${conventionName}`,
    },
    description,
    alternates: {
      canonical: `/conventions/${slug}`,
    },
    openGraph: {
      title: ogTitle,
      description,
      ...(bannerImages ? { images: bannerImages } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: ogTitle,
      description,
      ...(bannerImages ? { images: bannerImages } : {}),
    },
  };
}

export default async function ConventionLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const convention = await getConventionServer(slug);
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://conmeet.moe').replace(/\/$/, '');

  const eventJsonLd = convention
    ? {
        '@context': 'https://schema.org',
        '@type': 'Event',
        name: convention.name,
        startDate: convention.starts_at,
        endDate: convention.ends_at,
        url: `${siteUrl}/conventions/${convention.slug}`,
        description: convention.description || `Explore ${convention.name} on conmeet.moe.`,
        ...(convention.banner ? { image: [convention.banner] } : {}),
        ...(convention.venue_name || convention.city || convention.country
          ? {
              location: {
                '@type': 'Place',
                name: convention.venue_name || convention.name,
                address: {
                  '@type': 'PostalAddress',
                  addressLocality: convention.city || undefined,
                  addressCountry: convention.country || undefined,
                },
              },
            }
          : {}),
      }
    : null;

  return (
    <div className="flex min-h-[calc(100vh-4rem)] w-full flex-1 flex-col min-[900px]:flex-row">
      {eventJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(eventJsonLd) }}
        />
      )}
      <ConventionSidebar slug={slug} />
      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div className="flex-1">{children}</div>
        <Footer />
      </div>
    </div>
  );
}
