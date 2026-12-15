// Provided working card-reveal helper. Uses IntersectionObserver when available.

export function observeRevealCards(cards, onVisible = (el) => el.classList.add('is-visible')) {
  if (typeof IntersectionObserver !== 'function') {
    cards.forEach((card) => onVisible(card));
    return () => {};
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          onVisible(entry.target);
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.15 },
  );
  cards.forEach((card) => observer.observe(card));
  return () => observer.disconnect();
}
