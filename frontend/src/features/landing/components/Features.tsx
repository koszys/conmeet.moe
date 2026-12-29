import Link from 'next/link';
import { CalendarDays, Gift, Map as MapIcon, Palette, Sparkles, Users } from 'lucide-react';
import { Badge } from '@/shared/components/ui';

const FEATURES = [
  {
    id: 'meetups',
    title: 'Meetups',
    description:
      'Official and unofficial meetups with a headcount to see how many others are going. Use this section to share your socials, pictures, etc!',
    icon: Users,
    comingSoon: false,
  },
  {
    id: 'artist-alley',
    title: 'Artist Alley',
    description: 'Browse artists on the artist alley page to see who you want to visit!',
    icon: Palette,
    comingSoon: false,
  },
  {
    id: 'freebies',
    title: 'Freebies',
    description:
      'Browse freebies uploaded by others. Save them or upload some yourself so others can track them as well.',
    icon: Gift,
    comingSoon: false,
  },
  {
    id: 'maps',
    title: 'Maps',
    description:
      'Use the map to easily find the locations of meetups, artists, freebies, etc. Hopefully will make navigation easier for everybody at conventions. ദ്ദി ˉ꒳ˉ )✧',
    icon: MapIcon,
    comingSoon: false,
  },
  {
    id: 'schedules',
    title: 'Personal Schedule',
    description: 'Combine events, meetups, and panels into an easy schedule to follow.',
    icon: CalendarDays,
    comingSoon: true,
  },
];

export function Features() {
  return (
    <section id="features" className="halftone border-ink relative scroll-mt-20 border-y-2 py-20">
      <div className="mx-auto max-w-4xl px-4 md:px-6">
        <h2 className="font-display text-xl tracking-wide uppercase sm:text-3xl">how it works!</h2>
        <p className="mt-3 max-w-2xl text-zinc-600 dark:text-zinc-300">
          Some things that I felt could be improved when attending conventions. Hopefully it helps
          others out. If there are any features that you would like to be added then please use the{' '}
          <Link
            href="/contact"
            className="text-accent hover:text-accent-pop font-bold underline underline-offset-2 transition-colors"
          >
            Contact
          </Link>{' '}
          page. Thank you!
        </p>

        <ol className="mt-10">
          {FEATURES.map((feature, index) => (
            <li
              key={feature.id}
              id={feature.id}
              className="group border-ink flex scroll-mt-24 flex-row items-start gap-3 border-b-2 border-dashed py-8 transition-colors last:border-b-0 sm:gap-4 md:gap-8"
            >
              <div className="flex shrink-0 flex-col items-center gap-2">
                <span className="font-display text-accent group-hover:text-accent-pop text-2xl leading-none transition-colors sm:text-3xl md:text-4xl">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div className="border-ink flex h-10 w-10 items-center justify-center rounded-none border-2 bg-white shadow-[2px_2px_0_var(--ink)] sm:h-12 sm:w-12 dark:bg-zinc-900">
                  <feature.icon className="text-accent h-4 w-4 sm:h-5 sm:w-5" />
                </div>
              </div>

              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="font-display text-lg tracking-wide uppercase sm:text-xl">
                    {feature.title}
                  </h3>
                  {feature.comingSoon && (
                    <Badge variant="pop" size="sm" icon={Sparkles} className="font-display">
                      Coming Soon
                    </Badge>
                  )}
                </div>
                <p className="mt-2 max-w-xl leading-relaxed text-zinc-600 dark:text-zinc-300">
                  {feature.description}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
