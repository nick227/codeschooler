// Provided working scroll & reveal controller. Focus your edits on /styles.css.
import { observeRevealCards } from './reveal.js';
import { applyParallaxVars, computeScrollProgress } from './scroll.js';

export function mountParallax(root, win = typeof window !== 'undefined' ? window : null) {
  const cards = Array.from(root.querySelectorAll('.story-card'));

  function sync() {
    const scrollY = win && typeof win.scrollY === 'number' ? win.scrollY : 0;
    const doc = root.ownerDocument;
    const docEl = doc?.documentElement;
    const maxScroll = docEl ? Math.max(1, (docEl.scrollHeight || 0) - (win?.innerHeight || 0)) : 1000;
    const progress = computeScrollProgress(scrollY, maxScroll);
    applyParallaxVars(root, scrollY, progress);
    return { scrollY, progress };
  }

  let rafPending = false;
  function onScroll() {
    if (typeof requestAnimationFrame === 'function') {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(() => {
        rafPending = false;
        sync();
      });
    } else {
      sync();
    }
  }

  win?.addEventListener('scroll', onScroll, { passive: true });
  const stopReveal = observeRevealCards(cards);
  sync();

  return {
    sync,
    destroy: () => {
      win?.removeEventListener('scroll', onScroll);
      stopReveal();
    },
  };
}

if (typeof document !== 'undefined') {
  const app = document.querySelector('#parallax-app');
  if (app) mountParallax(app);
}
