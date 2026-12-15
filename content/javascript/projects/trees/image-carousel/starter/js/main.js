import { nextIndex, prevIndex, swipeDirection, wrapIndex } from './state.js';
import { renderCarousel } from './view.js';

export const AUTOPLAY_MS = 3500;

export function mountCarousel(root) {
  const carousel = root.querySelector('#carousel-root') || root;
  const viewport = root.querySelector('#carousel-viewport');
  const track = root.querySelector('#carousel-track');
  const slides = Array.from(root.querySelectorAll('.carousel__slide'));
  const dotsContainer = root.querySelector('#carousel-dots');
  const dots = Array.from(root.querySelectorAll('.carousel__dot'));
  const prevButton = root.querySelector('#prev-btn');
  const nextButton = root.querySelector('#next-btn');
  const status = root.querySelector('#carousel-status');
  const autoplayToggle = root.querySelector('#autoplay-toggle');

  const state = {
    index: 0,
    total: slides.length,
    autoplay: false,
  };

  let timerId = null;

  function render() {
    renderCarousel(
      { track, slides, dots, status, autoplayToggle },
      state,
    );
  }

  function goTo(index) {
    // Wrap index and re-render.
  }

  function startAutoplay() {
    // Schedule an interval every AUTOPLAY_MS to advance to the next slide.
  }

  function stopAutoplay() {
    // Clear any active interval without changing state.autoplay unless toggling off.
  }

  // Wire prev/next buttons, dot clicks, ArrowLeft/ArrowRight/Home/End keys,
  // pointer/touch swipe gestures, and autoplay toggle + hover/focus pause.

  render();

  return {
    getState: () => ({ ...state }),
    goTo,
    destroy: () => stopAutoplay(),
  };
}

if (typeof document !== 'undefined') {
  const app = document.querySelector('#carousel-app');
  if (app) mountCarousel(app);
}
