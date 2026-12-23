import { useEffect } from 'react';
import { prefersReducedMotion } from '../utils/viewTransition.js';

/** Pull distance -> offset, with more resistance the further it goes. */
export function rubberBand(distance, limit = 90) {
  const abs = Math.abs(distance);
  return Math.sign(distance) * limit * (1 - 1 / ((abs * 0.55) / limit + 1));
}

/**
 * Elastic bounce when the page is dragged past its top or bottom on touch screens.
 * iOS already does this natively, so it is left alone there.
 *
 * @param {import('react').RefObject<HTMLElement | null>} ref - content to move
 */
export function useElasticPull(ref) {
  useEffect(() => {
    const el = ref.current;
    const isTouch = window.matchMedia?.('(pointer: coarse)').matches;
    const isIos = window.CSS?.supports?.('-webkit-touch-callout', 'none');
    if (!el || !isTouch || isIos || prefersReducedMotion()) return undefined;

    const root = document.documentElement;
    const previousOverscroll = root.style.overscrollBehaviorY;
    root.style.overscrollBehaviorY = 'none';

    let start = null;
    let offset = 0;

    const onStart = (e) => {
      start = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
      offset = 0;
    };

    const onMove = (e) => {
      if (!start) return;
      const dx = e.touches[0].clientX - start.x;
      const dy = e.touches[0].clientY - start.y;

      if (!offset) {
        // Sideways gestures belong to the week strip and the entry cards.
        if (Math.abs(dx) > Math.abs(dy)) {
          start = null;
          return;
        }
        const atTop = window.scrollY <= 0;
        const atBottom = window.scrollY + window.innerHeight >= root.scrollHeight - 1;
        if (!((dy > 0 && atTop) || (dy < 0 && atBottom))) return;
      }

      if (e.cancelable) e.preventDefault();
      offset = rubberBand(dy);
      el.style.transition = 'none';
      el.style.transform = `translateY(${offset}px)`;
    };

    const onEnd = () => {
      start = null;
      if (!offset) return;
      offset = 0;
      el.style.transition = 'transform 420ms cubic-bezier(0.2, 1.3, 0.4, 1)';
      el.style.transform = '';
    };

    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onEnd);
    return () => {
      root.style.overscrollBehaviorY = previousOverscroll;
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
    };
  }, [ref]);
}
