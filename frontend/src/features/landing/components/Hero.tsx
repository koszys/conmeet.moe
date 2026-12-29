'use client';

import { ArrowDown, Sparkles, Star } from 'lucide-react';
import { MikuSilhouette, MikuTextHorizontal, MikuTextVertical } from '@/shared/components/miku';
import { useConventions } from '@/features/conventions/data/api';
import { isFeaturedVisible } from '@/features/conventions';

export function Hero() {
  const { data = [], isLoading } = useConventions();
  const hasFeatured = data.some((convention) => isFeaturedVisible(convention));

  function scrollToSection(id: string) {
    return (e: React.MouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
      const element = document.getElementById(id);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
      }
    };
  }

  return (
    <section className="relative overflow-hidden">
      <div className="halftone absolute inset-0" aria-hidden />
      <div aria-hidden className="scanlines pointer-events-none absolute inset-0 opacity-40" />

      {/* Desktop side graphics */}
      <MikuSilhouette className="text-accent/50 pointer-events-none absolute top-1/2 right-12 hidden h-112 w-auto -translate-y-1/2 xl:block" />
      <MikuTextVertical className="text-accent-pop pointer-events-none absolute top-1/2 left-30 hidden h-96 w-auto -translate-y-1/2 xl:block" />

      {/* Mobile/Tablet watermark silhouette background framing */}
      <MikuSilhouette className="text-accent/50 dark:text-accent/50 pointer-events-none absolute top-1/2 -right-10 h-96 w-auto -translate-y-1/2 sm:-right-4 xl:hidden" />

      <Star
        aria-hidden
        className="fill-accent-pop text-accent-pop absolute top-16 left-[17%] h-6 w-6 -rotate-12"
      />
      <Sparkles
        aria-hidden
        className="text-accent absolute right-[12%] bottom-24 hidden h-7 w-7 rotate-12 md:block"
      />
      <Star
        aria-hidden
        className="text-accent absolute bottom-40 left-[16%] hidden h-4 w-4 rotate-45 md:block"
      />

      <div className="relative mx-auto flex max-w-4xl flex-col items-center px-4 pt-12 pb-14 text-center sm:pt-16 sm:pb-18 md:pt-24 md:pb-24">
        {/* Mobile/Tablet horizontal header graphic */}
        <div className="flex items-center gap-2 xl:hidden">
          <MikuTextHorizontal className="text-accent-pop h-10 w-auto sm:h-12" />
        </div>

        <h1 className="font-display mt-3 text-2xl leading-[1.2] tracking-wide sm:text-4xl md:text-5xl xl:text-6xl">
          conmeet<span className="text-accent">.moe</span>
        </h1>

        <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-zinc-600 sm:mt-8 sm:text-lg dark:text-zinc-300">
          A community site for convention goers! Current features are listed below. Support and
          feedback is appreciated! (ㅅ´ ˘ `)
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:mt-10 sm:gap-5">
          {isLoading ? (
            <div
              aria-hidden
              className="flex flex-col items-center justify-center gap-4 sm:flex-row sm:gap-5"
            >
              <div className="border-ink/30 bg-accent/20 h-[52px] w-48 animate-pulse border-2 sm:h-[56px]" />
              <div className="border-ink/30 h-[52px] w-44 animate-pulse border-2 bg-white/60 sm:h-[56px] dark:bg-zinc-900/60" />
            </div>
          ) : hasFeatured ? (
            <>
              <div className="flex flex-col items-center justify-center gap-4 sm:flex-row sm:gap-5">
                <a
                  href="#featured-conventions"
                  onClick={scrollToSection('featured-conventions')}
                  className="border-ink bg-accent hover:bg-accent-pop font-display inline-flex touch-manipulation items-center gap-2 rounded-none border-2 px-7 py-4 text-xs tracking-wide text-white uppercase shadow-[4px_4px_0_var(--ink)] transition-all hover:translate-x-1 hover:translate-y-1 hover:shadow-none active:translate-x-1 active:translate-y-1 active:shadow-none sm:text-sm dark:text-zinc-950 dark:hover:text-white"
                >
                  Featured Cons
                  <Star className="h-4 w-4 fill-current" />
                </a>
                <a
                  href="#features"
                  onClick={scrollToSection('features')}
                  className="border-ink font-display text-ink hover:border-accent-pop hover:text-accent-pop dark:hover:border-accent-pop dark:hover:text-accent-pop inline-flex touch-manipulation items-center gap-2 rounded-none border-2 bg-white px-7 py-4 text-xs tracking-wide uppercase shadow-[4px_4px_0_var(--ink)] transition-all hover:translate-x-1 hover:translate-y-1 hover:shadow-none active:translate-x-1 active:translate-y-1 active:shadow-none sm:text-sm dark:bg-black dark:text-zinc-100"
                >
                  How it works!
                </a>
              </div>

              <a
                href="#conventions"
                onClick={scrollToSection('conventions')}
                className="border-ink font-display text-ink hover:border-accent-pop hover:text-accent-pop dark:hover:border-accent-pop dark:hover:text-accent-pop inline-flex touch-manipulation items-center gap-2 rounded-none border-2 bg-white px-6 py-3.5 text-xs tracking-wide uppercase shadow-[4px_4px_0_var(--ink)] transition-all hover:translate-x-1 hover:translate-y-1 hover:shadow-none active:translate-x-1 active:translate-y-1 active:shadow-none sm:text-sm dark:bg-black dark:text-zinc-100"
              >
                Check the line-up
                <ArrowDown className="h-4 w-4" />
              </a>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center gap-4 sm:flex-row sm:gap-5">
              <a
                href="#conventions"
                onClick={scrollToSection('conventions')}
                className="border-ink bg-accent hover:bg-accent-pop font-display inline-flex touch-manipulation items-center gap-2 rounded-none border-2 px-7 py-4 text-xs tracking-wide text-white uppercase shadow-[4px_4px_0_var(--ink)] transition-all hover:translate-x-1 hover:translate-y-1 hover:shadow-none active:translate-x-1 active:translate-y-1 active:shadow-none sm:text-sm dark:text-zinc-950 dark:hover:text-white"
              >
                Check the line-up
                <ArrowDown className="h-4 w-4" />
              </a>
              <a
                href="#features"
                onClick={scrollToSection('features')}
                className="border-ink font-display text-ink hover:border-accent-pop hover:text-accent-pop dark:hover:border-accent-pop dark:hover:text-accent-pop inline-flex touch-manipulation items-center gap-2 rounded-none border-2 bg-white px-7 py-4 text-xs tracking-wide uppercase shadow-[4px_4px_0_var(--ink)] transition-all hover:translate-x-1 hover:translate-y-1 hover:shadow-none active:translate-x-1 active:translate-y-1 active:shadow-none sm:text-sm dark:bg-black dark:text-zinc-100"
              >
                How it works!
              </a>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
