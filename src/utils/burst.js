import { prefersReducedMotion } from './viewTransition.js';

/**
 * Small one-shot particle burst from the centre of an element.
 *
 * @param {Element | null | undefined} element
 * @param {string[]} colors
 */
export function burstFrom(element, colors) {
  if (!element?.animate || prefersReducedMotion()) return;

  const rect = element.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  Object.assign(layer.style, {
    position: 'fixed',
    left: `${rect.left + rect.width / 2}px`,
    top: `${rect.top + rect.height / 2}px`,
    pointerEvents: 'none',
    zIndex: '2000',
  });

  const count = 12;
  const animations = [];
  for (let i = 0; i < count; i += 1) {
    const dot = document.createElement('span');
    const size = 4 + Math.random() * 4;
    Object.assign(dot.style, {
      position: 'absolute',
      width: `${size}px`,
      height: `${size}px`,
      margin: `${-size / 2}px`,
      borderRadius: '50%',
      background: colors[i % colors.length],
    });
    layer.append(dot);

    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const distance = 26 + Math.random() * 22;
    animations.push(
      dot.animate(
        [
          { transform: 'translate(0, 0) scale(1)', opacity: 1 },
          {
            transform: `translate(${Math.cos(angle) * distance}px, ${Math.sin(angle) * distance}px) scale(0)`,
            opacity: 0,
          },
        ],
        { duration: 520 + Math.random() * 180, easing: 'cubic-bezier(0.1, 0.7, 0.3, 1)', fill: 'forwards' },
      ).finished,
    );
  }

  document.body.append(layer);
  void Promise.allSettled(animations).then(() => layer.remove());
}
