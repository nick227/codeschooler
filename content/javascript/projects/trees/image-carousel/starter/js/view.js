// DOM rendering for the carousel track, slides, dot indicators, status, and autoplay button.

export function renderCarousel(elements, state) {
  const { track, slides, dots, status, autoplayToggle } = elements;
  // Move track with translateX(-<state.index * 100>%),
  // update slide aria-hidden, dot .is-active + aria-selected,
  // status text ("Slide X of N"), and autoplayToggle aria-pressed/textContent.
}
