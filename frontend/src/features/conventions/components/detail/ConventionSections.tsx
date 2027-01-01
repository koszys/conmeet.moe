'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, ChevronRight, Map as MapIcon, MapPin } from 'lucide-react';
import { CONBLOCK_PRIMARY, CONBLOCK_SECONDARY, ScrollableCardGrid } from '@/shared/components/ui';
import { cn } from '@/shared/lib/utils';
import { ArtistCard, useArtistAlleySettings, useConventionArtists } from '@/features/artist-alley';
import { FreebieCard, useFreebies, useFreebieSettings } from '@/features/freebies';
import { MeetupCard, useMeetups } from '@/features/meetups';
import type {
  ConventionSectionConfig,
  ConventionSectionsProps,
  SectionActivityItem,
} from '../../types';
import { getDefaultConventionSections } from '../../data/sections';

export function ConventionSections({
  convention,
  sections: explicitSections,
  extraSections = [],
  className,
}: ConventionSectionsProps) {
  const router = useRouter();
  const { data: freebiesData } = useFreebies({
    convention: convention.slug,
    page_size: 9,
  });
  const { data: freebieSettings } = useFreebieSettings();
  const { data: meetupsData } = useMeetups({
    conventionSlug: convention.slug,
    page_size: 6,
  });
  const { data: artistsData } = useConventionArtists(convention.slug, {
    page_size: 6,
  });
  const { data: artistSettings } = useArtistAlleySettings();
  const freebies = freebiesData?.results;
  const meetups = meetupsData?.results;
  const artists = artistsData?.results;

  const isFreebiesUnmounted =
    Boolean(convention.unmount_freebies) || Boolean(freebieSettings?.unmount_all_freebies);
  const isArtistAlleyUnmounted =
    Boolean(convention.unmount_artist_alley) || Boolean(artistSettings?.unmount_all_artist_alley);

  const baseSections = (explicitSections ?? getDefaultConventionSections(convention)).filter(
    (sec) =>
      !(isFreebiesUnmounted && sec.id === 'freebies') &&
      !(isArtistAlleyUnmounted && sec.id === 'artist-alley')
  );

  const allActiveFreebies = (freebies ?? []).filter((f) => !f.is_claimed);
  const activeFreebies = allActiveFreebies.slice(0, 9);
  const featuredMeetups = (meetups ?? []).slice(0, 6);
  const featuredArtists = (artists ?? []).slice(0, 6);

  return (
    <div className={cn('space-y-6', className)}>
      {/* Header bar */}
      <div className="border-ink flex flex-col justify-between gap-2 border-b-2 pb-3 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-display text-xl tracking-wide uppercase sm:text-2xl">
            Convention Activity Hub
          </h2>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300">
            Meetups, artist alley, and freebies for {convention.name}
          </p>
        </div>
      </div>

      {/* Venue Maps Showcase Card */}
      {convention.maps && convention.maps.length > 0 && (
        <section className="border-ink border-2 bg-white p-5 shadow-[4px_4px_0_var(--ink)] sm:p-6 dark:bg-zinc-900">
          <div className="border-ink flex items-center justify-between gap-3 border-b-2 pb-4">
            <Link
              href={`/conventions/${convention.slug}/map`}
              className="group/header flex min-w-0 items-center gap-3"
            >
              <div className="border-ink bg-accent-soft/25 flex h-10 w-10 shrink-0 items-center justify-center border-2 shadow-[2px_2px_0_var(--ink)] dark:bg-zinc-800">
                <MapIcon className="text-ink h-5 w-5 dark:text-zinc-100" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display group-hover/header:text-accent-pop truncate text-base tracking-wide uppercase transition-colors sm:text-lg dark:group-hover/header:text-[#ff5ea9]">
                  Venue Maps ({convention.maps.length})
                </h3>
                <p className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
                  {convention.maps.reduce((sum, m) => sum + (m.pins?.length ?? 0), 0)} pins across{' '}
                  {convention.maps.length} {convention.maps.length === 1 ? 'floor' : 'floors'}
                </p>
              </div>
            </Link>

            <Link
              href={`/conventions/${convention.slug}/map`}
              className={cn(
                CONBLOCK_PRIMARY,
                'inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap @min-[440px]:px-3.5'
              )}
            >
              <span className="hidden sm:inline">Open Map</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {convention.maps.map((m) => (
              <Link
                key={m.id}
                href={`/conventions/${convention.slug}/map?map=${m.id}`}
                className="border-ink group/tile flex flex-col overflow-hidden border-2 bg-zinc-50 shadow-[2px_2px_0_var(--ink)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none dark:bg-zinc-950"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-200 dark:bg-zinc-800">
                  <img
                    src={m.image}
                    alt={`${convention.name} — ${m.title}`}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-200 group-hover/tile:scale-105"
                  />
                </div>
                <div className="border-ink flex items-center justify-between gap-2 border-t-2 bg-white px-2.5 py-2 dark:bg-zinc-900">
                  <span className="font-display group-hover/tile:text-accent-pop truncate text-[11px] font-bold tracking-wide uppercase transition-colors dark:group-hover/tile:text-[#ff5ea9]">
                    {m.title}
                  </span>
                  {(m.pins?.length ?? 0) > 0 && (
                    <span className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-bold text-zinc-600 dark:text-zinc-300">
                      <MapPin className="text-accent h-3 w-3" />
                      {m.pins!.length}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Full-Width Showcase Sections */}
      <div className="space-y-6">
        {baseSections.map((section) => {
          if (section.id === 'freebies') {
            return (
              <OverviewShowcaseSection
                key={section.id}
                section={section}
                count={freebiesData ? freebiesData.count : undefined}
                isEmpty={activeFreebies.length === 0}
              >
                <ScrollableCardGrid
                  count={activeFreebies.length}
                  className="mt-5"
                  desktopColsClass="xl:grid-cols-3 @min-[880px]:grid-cols-3"
                >
                  {activeFreebies.map((freebie) => (
                    <FreebieCard
                      key={freebie.id}
                      freebie={freebie}
                      className="h-full"
                      defaultCondensed
                      showExpandToggle={false}
                      showFooterActions={false}
                      onOpenDetail={() =>
                        router.push(
                          `/conventions/${convention.slug}/freebies?freebie=${freebie.id}`
                        )
                      }
                    />
                  ))}
                </ScrollableCardGrid>
              </OverviewShowcaseSection>
            );
          }

          if (section.id === 'meetups') {
            return (
              <OverviewShowcaseSection
                key={section.id}
                section={section}
                count={meetupsData ? meetupsData.count : undefined}
                isEmpty={featuredMeetups.length === 0}
              >
                <ScrollableCardGrid count={featuredMeetups.length} className="mt-5">
                  {featuredMeetups.map((meetup) => (
                    <MeetupCard key={meetup.id} meetup={meetup} conventionSlug={convention.slug} />
                  ))}
                </ScrollableCardGrid>
              </OverviewShowcaseSection>
            );
          }

          if (section.id === 'artist-alley') {
            return (
              <OverviewShowcaseSection
                key={section.id}
                section={section}
                count={artistsData ? artistsData.count : undefined}
                isEmpty={featuredArtists.length === 0}
              >
                <ScrollableCardGrid count={featuredArtists.length} className="mt-5">
                  {featuredArtists.map((artist) => (
                    <ArtistCard key={artist.id} artist={artist} conventionSlug={convention.slug} />
                  ))}
                </ScrollableCardGrid>
              </OverviewShowcaseSection>
            );
          }

          return <ActivityCard key={section.id} section={section} />;
        })}

        {extraSections.length > 0 && (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {extraSections.map((section) => (
              <ActivityCard key={section.id} section={section} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SectionCardFooter({ section }: { section: ConventionSectionConfig }) {
  return (
    <div className="border-ink mt-5 flex flex-wrap items-center justify-end gap-2 border-t-2 border-dashed pt-4">
      {section.secondaryAction &&
        (section.secondaryAction.disabled ? (
          <button
            type="button"
            disabled
            title={section.secondaryAction.disabledReason || section.secondaryAction.label}
            aria-label={section.secondaryAction.disabledReason || section.secondaryAction.label}
            className={cn(
              CONBLOCK_SECONDARY,
              'inline-flex cursor-not-allowed items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold tracking-wider whitespace-nowrap uppercase opacity-50 hover:translate-x-0 hover:translate-y-0 hover:shadow-[2px_2px_0_var(--ink)] @min-[440px]:px-3.5'
            )}
          >
            {section.secondaryAction.icon && (
              <section.secondaryAction.icon className="h-3.5 w-3.5 shrink-0" />
            )}
            {section.secondaryAction.shortLabel ? (
              <>
                <span className="hidden @min-[440px]:inline">{section.secondaryAction.label}</span>
                <span className="@min-[440px]:hidden">{section.secondaryAction.shortLabel}</span>
              </>
            ) : (
              <span>{section.secondaryAction.label}</span>
            )}
          </button>
        ) : (
          <Link
            href={section.secondaryAction.href ?? section.primaryAction.href}
            title={section.secondaryAction.label}
            aria-label={section.secondaryAction.label}
            className={cn(
              CONBLOCK_SECONDARY,
              'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold tracking-wider whitespace-nowrap uppercase @min-[440px]:px-3.5'
            )}
          >
            {section.secondaryAction.icon && (
              <section.secondaryAction.icon className="h-3.5 w-3.5 shrink-0" />
            )}
            {section.secondaryAction.shortLabel ? (
              <>
                <span className="hidden @min-[440px]:inline">{section.secondaryAction.label}</span>
                <span className="@min-[440px]:hidden">{section.secondaryAction.shortLabel}</span>
              </>
            ) : (
              <span>{section.secondaryAction.label}</span>
            )}
          </Link>
        ))}

      <Link
        href={section.primaryAction.href}
        title={section.primaryAction.label}
        aria-label={section.primaryAction.label}
        className={cn(
          CONBLOCK_PRIMARY,
          'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap @min-[440px]:px-3.5'
        )}
      >
        {section.primaryAction.shortLabel ? (
          <>
            <span className="hidden @min-[440px]:inline">{section.primaryAction.label}</span>
            <span className="@min-[440px]:hidden">{section.primaryAction.shortLabel}</span>
          </>
        ) : (
          <span>{section.primaryAction.label}</span>
        )}
        <ArrowRight className="h-3.5 w-3.5 shrink-0" />
      </Link>
    </div>
  );
}

function OverviewShowcaseSection({
  section,
  count,
  isEmpty,
  children,
}: {
  section: ConventionSectionConfig;
  count?: number;
  isEmpty: boolean;
  children: ReactNode;
}) {
  const Icon = section.icon;

  return (
    <section
      id={section.id}
      className="border-ink @container border-2 bg-white p-5 shadow-[4px_4px_0_var(--ink)] sm:p-6 dark:bg-zinc-900"
    >
      {/* Header */}
      <div className="border-ink flex items-center justify-between gap-3 border-b-2 pb-4">
        <Link
          href={section.primaryAction.href}
          className="group/header flex min-w-0 items-center gap-3"
        >
          <div className="border-ink bg-accent-soft/25 flex h-10 w-10 shrink-0 items-center justify-center border-2 shadow-[2px_2px_0_var(--ink)] dark:bg-zinc-800">
            <Icon className="text-ink h-5 w-5 dark:text-zinc-100" />
          </div>
          <h3 className="font-display group-hover/header:text-accent-pop truncate text-base tracking-wide whitespace-nowrap uppercase transition-colors sm:text-lg dark:group-hover/header:text-[#ff5ea9]">
            {section.title}
            {typeof count === 'number' ? ` (${count})` : ''}
          </h3>
        </Link>
      </div>

      {/* Cards Grid or Empty State */}
      {isEmpty ? (
        <div className="border-ink/40 mt-5 flex flex-col items-center justify-center border-2 border-dashed bg-zinc-50/50 px-4 py-8 text-center dark:border-zinc-700 dark:bg-zinc-950/30">
          <div className="border-ink/30 mb-2.5 flex h-11 w-11 items-center justify-center border-2 bg-white text-zinc-400 dark:border-zinc-700 dark:bg-zinc-900">
            <Icon className="h-5 w-5" />
          </div>
          <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
            {section.emptyState?.message ?? 'No recent activity.'}
          </p>
          {section.emptyState?.actionLabel && section.emptyState?.actionHref && (
            <Link
              href={section.emptyState.actionHref}
              className="text-accent hover:text-accent-pop mt-2.5 inline-flex items-center gap-1 text-xs font-bold uppercase transition-colors dark:hover:text-[#ff5ea9]"
            >
              {section.emptyState.actionLabel}
              <ArrowRight className="h-3 w-3" />
            </Link>
          )}
        </div>
      ) : (
        children
      )}

      <SectionCardFooter section={section} />
    </section>
  );
}

function ActivityCard({ section }: { section: ConventionSectionConfig }) {
  const Icon = section.icon;
  const hasActivities = section.activities.length > 0;

  return (
    <article
      id={section.id}
      className="border-ink group @container flex flex-col justify-between border-2 bg-white p-5 shadow-[4px_4px_0_var(--ink)] transition-all sm:p-6 dark:bg-zinc-900"
    >
      <div className="flex flex-1 flex-col">
        <div className="border-ink flex items-center justify-between gap-2 border-b-2 pb-4">
          <Link
            href={section.primaryAction.href}
            className="group/header flex min-w-0 items-center gap-3"
          >
            <div className="border-ink bg-accent-soft/25 flex h-10 w-10 shrink-0 items-center justify-center border-2 shadow-[2px_2px_0_var(--ink)] dark:bg-zinc-800">
              <Icon className="text-ink h-5 w-5 dark:text-zinc-100" />
            </div>
            <h3 className="font-display group-hover/header:text-accent-pop truncate text-base tracking-wide uppercase transition-colors sm:text-lg dark:group-hover/header:text-[#ff5ea9]">
              {section.title}
            </h3>
          </Link>
        </div>

        {hasActivities ? (
          <>
            <div className="mt-3.5 mb-2.5">
              <span className="font-display text-[11px] tracking-wider text-zinc-500 uppercase dark:text-zinc-300">
                {section.activityHeader ?? 'Recent Activity'}
              </span>
            </div>
            <div className="border-ink divide-ink divide-y-2 border-2 border-dashed bg-zinc-50/70 dark:bg-zinc-950/40">
              {section.activities.map((item) => (
                <ActivityRow key={item.id} item={item} />
              ))}
            </div>
          </>
        ) : (
          <div className="border-ink/40 mt-4 flex flex-1 flex-col items-center justify-center border-2 border-dashed bg-zinc-50/50 px-4 py-6 text-center dark:border-zinc-700 dark:bg-zinc-950/30">
            <div className="border-ink/30 mb-2.5 flex h-10 w-10 items-center justify-center border-2 bg-white text-zinc-400 dark:border-zinc-700 dark:bg-zinc-900">
              <Icon className="h-5 w-5" />
            </div>
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
              {section.emptyState?.message ?? 'No recent activity.'}
            </p>
            {section.emptyState?.actionLabel && section.emptyState?.actionHref && (
              <Link
                href={section.emptyState.actionHref}
                className="text-accent hover:text-accent-pop mt-2 inline-flex items-center gap-1 text-xs font-bold uppercase transition-colors dark:hover:text-[#ff5ea9]"
              >
                {section.emptyState.actionLabel}
                <ArrowRight className="h-3 w-3" />
              </Link>
            )}
          </div>
        )}

        {section.customContent && <div className="mt-3">{section.customContent}</div>}
      </div>

      <SectionCardFooter section={section} />
    </article>
  );
}

function ActivityRow({ item }: { item: SectionActivityItem }) {
  const StatIcon = item.stat?.icon;
  const SubtitleIcon = item.subtitleIcon ?? MapPin;

  const itemBadgeClasses =
    item.badge?.variant === 'pop'
      ? 'bg-accent-pop/15 text-accent-pop border-accent-pop/40'
      : item.badge?.variant === 'accent'
        ? 'bg-accent/15 text-accent border-accent/40'
        : 'bg-zinc-200/80 text-zinc-700 border-zinc-400 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-600';

  const content = (
    <div className="group/row hover:bg-accent/5 flex items-center justify-between gap-3 p-3.5 transition-colors dark:hover:bg-zinc-800/80">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          {item.badge && (
            <span
              className={cn(
                'py-0.2 inline-block border px-1.5 text-[10px] font-bold tracking-wider uppercase',
                itemBadgeClasses
              )}
            >
              {item.badge.text}
            </span>
          )}
          <h4 className="group-hover/row:text-accent-pop truncate text-xs font-semibold text-zinc-900 transition-colors sm:text-sm dark:text-zinc-100 dark:group-hover/row:text-[#ff5ea9]">
            {item.title}
          </h4>
        </div>

        {item.subtitle && (
          <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300">
            <SubtitleIcon className="text-accent h-3 w-3 shrink-0" />
            <span className="truncate">{item.subtitle}</span>
          </p>
        )}

        {item.meta && (
          <p className="mt-0.5 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
            {item.meta}
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {item.stat && (
          <div className="border-ink flex items-center gap-1 border bg-white px-2 py-1 text-[11px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
            {StatIcon && <StatIcon className="text-accent h-3 w-3" />}
            <span>{item.stat.value}</span>
            {item.stat.label && (
              <span className="font-normal text-zinc-500">{item.stat.label}</span>
            )}
          </div>
        )}
        {item.href && (
          <ChevronRight className="group-hover/row:text-accent-pop h-4 w-4 text-zinc-400 transition-transform group-hover/row:translate-x-0.5 dark:group-hover/row:text-[#ff5ea9]" />
        )}
      </div>
    </div>
  );

  if (item.href) {
    return (
      <Link href={item.href} className="block">
        {content}
      </Link>
    );
  }

  return content;
}
