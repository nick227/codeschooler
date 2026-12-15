import { bodyHtml } from 'virtual:project';
import { activeCount, advance } from 'virtual:timers';
import { debounce } from '../js/debounce.js';
import { fetchSuggestions, nextHighlightIndex, splitMatch } from '../js/search.js';
import { SEARCH_DEBOUNCE_MS, mountAutocomplete } from '../js/main.js';
import { renderAutocomplete } from '../js/view.js';

export { debounce, fetchSuggestions, nextHighlightIndex, splitMatch, renderAutocomplete };

function mount(options = {}) {
  const root = document.getElementById('preview-root');
  root.innerHTML = bodyHtml();
  const app = root.querySelector('#search-app');
  if (!app) throw new Error('index.html needs <main id="search-app">');
  const controller = mountAutocomplete(app, options);
  return { app, controller };
}

function typeQuery(app, value) {
  const input = app.querySelector('#search-input');
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function dispatchKey(target, key) {
  const event = new Event('keydown', { bubbles: true, cancelable: true });
  event.key = key;
  target.dispatchEvent(event);
}

const flushMicrotasks = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

export function testDebounceCoalescing() {
  const calls = [];
  const fn = debounce((v) => calls.push(v), 200);
  fn('a');
  advance(100);
  fn('ab');
  advance(199);
  const before = calls.length;
  advance(1);
  return { before, calls };
}

export function testDebounceCancel() {
  const calls = [];
  const fn = debounce((v) => calls.push(v), 200);
  fn('abc');
  fn.cancel();
  advance(300);
  return { calls, timersLeft: activeCount() };
}

export function testDebounceAndHelpers() {
  return {
    split: splitMatch('Async and Await', 'await'),
    down0: nextHighlightIndex(-1, 'ArrowDown', 3),
    upWrap: nextHighlightIndex(0, 'ArrowUp', 3),
    empty: nextHighlightIndex(0, 'ArrowDown', 0),
  };
}

export async function testFetchSuggestionsDirect() {
  const blank = await fetchSuggestions('   ');
  const payload = await fetchSuggestions('css');
  return {
    blankCount: blank.results.length,
    cssCount: payload.results.length,
    firstHasCss: payload.results.some((r) => r.title.toLowerCase().includes('css')),
  };
}

export async function testDebouncedApiSearchAndKeyboard() {
  const { app, controller } = mount();
  try {
    const input = app.querySelector('#search-input');
    typeQuery(app, 'a');
    advance(100);
    typeQuery(app, 'as');
    advance(SEARCH_DEBOUNCE_MS);
    await flushMicrotasks();

    const titles = Array.from(app.querySelectorAll('.search-box__option')).map((li) => li.textContent);
    const expandedOpen = input.getAttribute('aria-expanded');
    dispatchKey(input, 'ArrowDown');
    const activeId = input.getAttribute('aria-activedescendant');
    dispatchKey(input, 'Enter');
    const selectedTitle = app.querySelector('#selected-title').textContent.trim();
    const expandedAfterSelect = input.getAttribute('aria-expanded');
    return {
      resultCount: titles.length,
      hasAsync: titles.some((t) => t.includes('Async and Await')),
      expandedOpen,
      activeId,
      selectedTitle,
      expandedAfterSelect,
    };
  } finally {
    controller.destroy();
  }
}

export async function testStaleResponsesAndEscape() {
  const pending = [];
  const searchFn = (q) => new Promise((resolve) => pending.push({ q, resolve }));
  const { app, controller } = mount({ searchFn });
  try {
    const input = app.querySelector('#search-input');
    typeQuery(app, 'old');
    advance(SEARCH_DEBOUNCE_MS);
    typeQuery(app, 'new');
    advance(SEARCH_DEBOUNCE_MS);

    // Newer request resolves first, older stale request resolves second.
    pending[1].resolve({ query: 'new', results: [{ id: 'new', title: 'New Match', category: 'Test', summary: 'Fresh' }] });
    await flushMicrotasks();
    pending[0].resolve({ query: 'old', results: [{ id: 'old', title: 'Stale Match', category: 'Test', summary: 'Old' }] });
    await flushMicrotasks();

    const shownAfterRace = Array.from(app.querySelectorAll('.search-box__option')).map((li) => li.textContent);
    dispatchKey(input, 'Escape');
    const hiddenOnEscape = app.querySelector('#search-listbox').hidden;
    app.querySelector('#search-clear').click();
    return {
      shownCount: shownAfterRace.length,
      keptNew: shownAfterRace.some((t) => t.includes('New Match')),
      droppedStale: !shownAfterRace.some((t) => t.includes('Stale Match')),
      hiddenOnEscape,
      clearedValue: input.value,
      timersLeft: activeCount(),
    };
  } finally {
    controller.destroy();
  }
}
