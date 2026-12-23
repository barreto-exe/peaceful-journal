import { flushSync } from 'react-dom';

export function prefersReducedMotion() {
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

/**
 * Applies a React state change inside a View Transition, so shared elements
 * (matched by `viewTransitionName`) morph instead of being swapped.
 * Browsers without support, or with reduced motion, just get the change.
 *
 * @param {() => void} change - sets state; it is flushed synchronously
 * @param {() => void} [afterCommit] - runs once the DOM is updated (e.g. scroll)
 * @returns {Promise<void>} resolves when the DOM has been updated
 */
export async function withViewTransition(change, afterCommit) {
  const apply = () => {
    flushSync(change);
    afterCommit?.();
  };

  if (!document.startViewTransition || prefersReducedMotion()) {
    apply();
    return;
  }

  const transition = document.startViewTransition(apply);
  // A newer transition may skip this one; the DOM update still happens.
  transition.ready.catch(() => {});
  await transition.updateCallbackDone;
}

/**
 * Theme change revealed as a circle that opens from `origin`.
 *
 * @param {() => void} change
 * @param {{ x: number, y: number } | null | undefined} origin
 */
export async function withThemeReveal(change, origin) {
  if (!document.startViewTransition || prefersReducedMotion()) {
    flushSync(change);
    return;
  }

  const root = document.documentElement;
  const x = origin?.x ?? window.innerWidth / 2;
  const y = origin?.y ?? 0;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  root.style.setProperty('--pj-x', `${x}px`);
  root.style.setProperty('--pj-y', `${y}px`);
  root.style.setProperty('--pj-r', `${radius}px`);
  root.classList.add('pj-theme-switch');

  const transition = document.startViewTransition(() => flushSync(change));
  transition.ready.catch(() => {});
  try {
    await transition.finished;
  } finally {
    root.classList.remove('pj-theme-switch');
  }
}
