// DOM rendering for the carousel track, slides, dot indicators, status, and autoplay button.

export function renderCarousel(elements, state) {
  const { track, slides, dots, status, autoplayToggle } = elements;
  if (track) {
    track.style.transform = `translateX(-${state.index * 100}%)`;
  }
  slides.forEach((slide, idx) => {
    slide.setAttribute('aria-hidden', idx === state.index ? 'false' : 'true');
  });
  dots.forEach((dot, idx) => {
    const active = idx === state.index;
    dot.classList.toggle('is-active', active);
    dot.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  if (status) {
    status.textContent = state.total > 0 ? `Slide ${state.index + 1} of ${state.total}` : 'No slides';
  }
  if (autoplayToggle) {
    autoplayToggle.setAttribute('aria-pressed', state.autoplay ? 'true' : 'false');
    autoplayToggle.textContent = state.autoplay ? 'Pause autoplay' : 'Start autoplay';
  }
}
