'use client';

import { useEffect } from 'react';

export function useLandingScrollSpy(isLoading: boolean) {
  // Ensure scroll position accurately respects target hash (e.g. #conventions or #featured-conventions) after hydration & layout settle
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash;
    if (!hash) return;
    const id = hash.replace('#', '');

    let cancelled = false;
    const cancelScroll = () => {
      cancelled = true;
    };

    window.addEventListener('wheel', cancelScroll, { passive: true, once: true });
    window.addEventListener('touchmove', cancelScroll, { passive: true, once: true });

    const scrollToTarget = () => {
      if (cancelled) return;
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView({ behavior: 'auto' });
      }
    };

    scrollToTarget();
    const frameId = requestAnimationFrame(scrollToTarget);
    const t1 = setTimeout(scrollToTarget, 100);
    const t2 = setTimeout(scrollToTarget, 300);

    return () => {
      window.removeEventListener('wheel', cancelScroll);
      window.removeEventListener('touchmove', cancelScroll);
      cancelAnimationFrame(frameId);
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isLoading]);
}
