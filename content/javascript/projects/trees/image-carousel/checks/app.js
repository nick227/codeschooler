import { bodyHtml } from 'virtual:project';
import { activeCount, advance } from 'virtual:timers';
import { AUTOPLAY_MS, mountCarousel } from '../js/main.js';
import { nextIndex, prevIndex, swipeDirection, wrapIndex } from '../js/state.js';
import { renderCarousel } from '../js/view.js';

export { wrapIndex, nextIndex, prevIndex, swipeDirection, renderCarousel };

function mount() {
  const root = document.getElementById('preview-root');
  root.innerHTML = bodyHtml();
  const app = root.querySelector('#carousel-app');
  if (!app) throw new Error('index.html needs <main id="carousel-app">');
  const controller = mountCarousel(app);
  return { app, controller };
}

function dispatchKey(target, key) {
  const event = new Event('keydown', { bubbles: true, cancelable: true });
  event.key = key;
  target.dispatchEvent(event);
}

function dispatchPointer(target, type, clientX) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  event.clientX = clientX;
  target.dispatchEvent(event);
}

export function testWrappingMath() {
  return {
    neg: wrapIndex(-1, 4),
    over: wrapIndex(5, 4),
    zero: wrapIndex(2, 0),
    next: nextIndex(3, 4),
    prev: prevIndex(0, 4),
  };
}

export function testSwipeMath() {
  return {
    swipeLeft: swipeDirection(-60),
    swipeRight: swipeDirection(55),
    swipeSmall: swipeDirection(-15),
  };
}

export function testRenderCarousel() {
  const root = document.getElementById('preview-root');
  root.innerHTML = bodyHtml();
  const app = root.querySelector('#carousel-app');
  const track = app.querySelector('#carousel-track');
  const slides = Array.from(app.querySelectorAll('.carousel__slide'));
  const dots = Array.from(app.querySelectorAll('.carousel__dot'));
  const status = app.querySelector('#carousel-status');
  const autoplayToggle = app.querySelector('#autoplay-toggle');
  renderCarousel({ track, slides, dots, status, autoplayToggle }, { index: 1, total: slides.length, autoplay: false });
  return {
    transform: track.style.transform,
    status: status.textContent.trim(),
    activeDot: dots[1].classList.contains('is-active'),
    slide1Hidden: slides[1].getAttribute('aria-hidden'),
  };
}

export function testButtonAndDotNavigation() {
  const { app, controller } = mount();
  try {
    app.querySelector('#next-btn').click();
    const afterNext = app.querySelector('#carousel-status').textContent.trim();
    app.querySelector('#prev-btn').click();
    app.querySelector('#prev-btn').click();
    const afterWrapPrev = app.querySelector('#carousel-status').textContent.trim();
    const thirdDot = app.querySelectorAll('.carousel__dot')[2];
    thirdDot.click();
    return {
      afterNext,
      afterWrapPrev,
      afterDot: app.querySelector('#carousel-status').textContent.trim(),
      trackTransform: app.querySelector('#carousel-track').style.transform,
      dotSelected: thirdDot.getAttribute('aria-selected'),
      slideHidden0: app.querySelectorAll('.carousel__slide')[0].getAttribute('aria-hidden'),
      slideHidden2: app.querySelectorAll('.carousel__slide')[2].getAttribute('aria-hidden'),
    };
  } finally {
    controller.destroy();
  }
}

export function testKeyboardAndSwipe() {
  const { app, controller } = mount();
  try {
    const carousel = app.querySelector('#carousel-root');
    const viewport = app.querySelector('#carousel-viewport');
    dispatchKey(carousel, 'ArrowRight');
    const afterRight = app.querySelector('#carousel-status').textContent.trim();
    dispatchKey(carousel, 'End');
    const afterEnd = app.querySelector('#carousel-status').textContent.trim();
    dispatchKey(carousel, 'Home');
    const afterHome = app.querySelector('#carousel-status').textContent.trim();
    dispatchPointer(viewport, 'pointerdown', 240);
    dispatchPointer(viewport, 'pointerup', 160);
    const afterSwipeNext = app.querySelector('#carousel-status').textContent.trim();
    dispatchPointer(viewport, 'pointerdown', 120);
    dispatchPointer(viewport, 'pointerup', 210);
    const afterSwipePrev = app.querySelector('#carousel-status').textContent.trim();
    return { afterRight, afterEnd, afterHome, afterSwipeNext, afterSwipePrev };
  } finally {
    controller.destroy();
  }
}

export function testAutoplayAndPause() {
  const { app, controller } = mount();
  try {
    const carousel = app.querySelector('#carousel-root');
    const toggle = app.querySelector('#autoplay-toggle');
    toggle.click();
    const pressedOn = toggle.getAttribute('aria-pressed');
    advance(AUTOPLAY_MS);
    const afterOneTick = app.querySelector('#carousel-status').textContent.trim();

    carousel.dispatchEvent(new Event('mouseenter', { bubbles: false }));
    advance(AUTOPLAY_MS * 2);
    const whilePaused = app.querySelector('#carousel-status').textContent.trim();

    carousel.dispatchEvent(new Event('mouseleave', { bubbles: false }));
    advance(AUTOPLAY_MS);
    const afterResume = app.querySelector('#carousel-status').textContent.trim();

    toggle.click();
    const pressedOff = toggle.getAttribute('aria-pressed');
    const timersLeft = activeCount();
    return { pressedOn, afterOneTick, whilePaused, afterResume, pressedOff, timersLeft };
  } finally {
    controller.destroy();
  }
}
