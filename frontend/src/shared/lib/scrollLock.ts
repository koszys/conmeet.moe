let lockCount = 0;
let previousHtmlOverflow = '';
let previousHtmlOverscroll = '';

/**
 * Ref-counted document scroll lock.
 * Locks root scrolling on `documentElement` only (avoiding `body` overflow-hidden,
 * which creates a new scroll container and breaks `position: sticky` sidebars).
 */
export function lockBodyScroll(): () => void {
  if (typeof document === 'undefined') {
    return () => {};
  }

  if (lockCount === 0) {
    previousHtmlOverflow = document.documentElement.style.overflow;
    previousHtmlOverscroll = document.documentElement.style.overscrollBehavior;

    document.documentElement.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehavior = 'none';
  }
  lockCount++;

  let unlocked = false;
  return () => {
    if (unlocked) return;
    unlocked = true;
    lockCount = Math.max(0, lockCount - 1);
    if (lockCount === 0) {
      document.documentElement.style.overflow = previousHtmlOverflow || '';
      document.documentElement.style.overscrollBehavior = previousHtmlOverscroll || '';
    }
  };
}
