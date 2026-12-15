// Pure scroll-progress math and CSS custom property updater (provided working).

export function computeScrollProgress(scrollY, maxScroll) {
  if (!Number.isFinite(maxScroll) || maxScroll <= 0) return 0;
  const clamped = Math.max(0, Math.min(scrollY, maxScroll));
  return Number((clamped / maxScroll).toFixed(4));
}

export function applyParallaxVars(root, scrollY, progress) {
  if (!root || !root.style) return;
  root.style.setProperty('--scroll-y', `${Math.max(0, scrollY)}px`);
  root.style.setProperty('--scroll-progress', String(progress));
}
