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
  let dragStartX = null;

  function render() {
    renderCarousel(
      { track, slides, dots, status, autoplayToggle },
      state,
    );
  }

  function goTo(index) {
    state.index = wrapIndex(index, state.total);
    render();
  }

  function stopAutoplay() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function startAutoplay() {
    stopAutoplay();
    if (!state.autoplay || state.total <= 1) return;
    timerId = setInterval(() => {
      goTo(nextIndex(state.index, state.total));
    }, AUTOPLAY_MS);
  }

  prevButton?.addEventListener('click', () => {
    goTo(prevIndex(state.index, state.total));
  });

  nextButton?.addEventListener('click', () => {
    goTo(nextIndex(state.index, state.total));
  });

  dotsContainer?.addEventListener('click', (event) => {
    const target = event.target?.closest ? event.target.closest('[data-index]') : event.target;
    if (!target || target.dataset?.index === undefined) return;
    const next = Number(target.dataset.index);
    if (Number.isInteger(next)) goTo(next);
  });

  carousel?.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      goTo(nextIndex(state.index, state.total));
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goTo(prevIndex(state.index, state.total));
    } else if (event.key === 'Home') {
      event.preventDefault();
      goTo(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      goTo(state.total - 1);
    }
  });

  function readClientX(event) {
    if (typeof event.clientX === 'number') return event.clientX;
    const touch = event.changedTouches?.[0] || event.touches?.[0];
    return touch && typeof touch.clientX === 'number' ? touch.clientX : null;
  }

  function onDragStart(event) {
    dragStartX = readClientX(event);
  }

  function onDragEnd(event) {
    if (dragStartX === null) return;
    const endX = readClientX(event);
    const startX = dragStartX;
    dragStartX = null;
    if (endX === null) return;
    const dir = swipeDirection(endX - startX);
    if (dir === 'next') goTo(nextIndex(state.index, state.total));
    else if (dir === 'prev') goTo(prevIndex(state.index, state.total));
  }

  viewport?.addEventListener('pointerdown', onDragStart);
  viewport?.addEventListener('pointerup', onDragEnd);
  viewport?.addEventListener('touchstart', onDragStart);
  viewport?.addEventListener('touchend', onDragEnd);

  autoplayToggle?.addEventListener('click', () => {
    state.autoplay = !state.autoplay;
    if (state.autoplay) startAutoplay();
    else stopAutoplay();
    render();
  });

  carousel?.addEventListener('mouseenter', stopAutoplay);
  carousel?.addEventListener('mouseleave', () => {
    if (state.autoplay) startAutoplay();
  });
  carousel?.addEventListener('focusin', stopAutoplay);
  carousel?.addEventListener('focusout', () => {
    if (state.autoplay) startAutoplay();
  });

  render();

  return {
    getState: () => ({ ...state }),
    goTo,
    destroy: () => {
      state.autoplay = false;
      stopAutoplay();
    },
  };
}

if (typeof document !== 'undefined') {
  const app = document.querySelector('#carousel-app');
  if (app) mountCarousel(app);
}
