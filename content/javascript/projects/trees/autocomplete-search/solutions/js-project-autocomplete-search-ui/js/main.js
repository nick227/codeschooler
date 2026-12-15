import { debounce } from './debounce.js';
import { fetchSuggestions, nextHighlightIndex } from './search.js';
import { renderAutocomplete } from './view.js';

export const SEARCH_DEBOUNCE_MS = 250;

export function mountAutocomplete(root, options = {}) {
  const input = root.querySelector('#search-input');
  const clearButton = root.querySelector('#search-clear');
  const status = root.querySelector('#search-status');
  const listbox = root.querySelector('#search-listbox');
  const selectedPanel = root.querySelector('#selected-panel');
  const selectedCategory = root.querySelector('#selected-category');
  const selectedTitle = root.querySelector('#selected-title');
  const selectedSummary = root.querySelector('#selected-summary');
  const searchFn = options.searchFn || fetchSuggestions;

  const state = {
    query: '',
    results: [],
    activeIndex: -1,
    open: false,
    loading: false,
    error: '',
    selected: null,
  };

  let latestRequestId = 0;

  function render() {
    renderAutocomplete(
      { input, clearButton, status, listbox, selectedPanel, selectedCategory, selectedTitle, selectedSummary },
      state,
    );
  }

  async function runSearch(query) {
    const trimmed = query.trim();
    const requestId = ++latestRequestId;
    if (!trimmed) {
      state.results = [];
      state.activeIndex = -1;
      state.open = false;
      state.loading = false;
      state.error = '';
      render();
      return;
    }
    state.loading = true;
    state.error = '';
    render();
    try {
      const payload = await searchFn(trimmed);
      if (requestId !== latestRequestId) return;
      state.results = Array.isArray(payload?.results) ? payload.results : [];
      state.activeIndex = -1;
      state.open = true;
      state.loading = false;
      render();
    } catch (err) {
      if (requestId !== latestRequestId) return;
      state.results = [];
      state.activeIndex = -1;
      state.open = false;
      state.loading = false;
      state.error = err instanceof Error ? err.message : 'Search failed';
      render();
    }
  }

  const debouncedSearch = debounce((q) => {
    void runSearch(q);
  }, SEARCH_DEBOUNCE_MS);

  function selectIndex(index) {
    const item = state.results[index];
    if (!item) return;
    state.selected = item;
    state.query = item.title;
    if (input) input.value = item.title;
    state.open = false;
    state.activeIndex = -1;
    render();
  }

  input?.addEventListener('input', () => {
    state.query = input.value;
    state.error = '';
    if (!state.query.trim()) {
      latestRequestId++;
      debouncedSearch.cancel();
      state.results = [];
      state.activeIndex = -1;
      state.open = false;
      state.loading = false;
      render();
      return;
    }
    state.loading = true;
    render();
    debouncedSearch(state.query);
  });

  input?.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (state.results.length === 0) return;
      event.preventDefault();
      state.open = true;
      state.activeIndex = nextHighlightIndex(state.activeIndex, event.key, state.results.length);
      render();
    } else if (event.key === 'Enter') {
      if (state.open && state.activeIndex >= 0) {
        event.preventDefault();
        selectIndex(state.activeIndex);
      }
    } else if (event.key === 'Escape') {
      debouncedSearch.cancel();
      state.open = false;
      state.activeIndex = -1;
      render();
    }
  });

  listbox?.addEventListener('click', (event) => {
    let node = event.target;
    while (node && node !== listbox) {
      if (node.dataset && node.dataset.index !== undefined) {
        selectIndex(Number(node.dataset.index));
        return;
      }
      node = node.parentNode;
    }
  });

  clearButton?.addEventListener('click', () => {
    latestRequestId++;
    debouncedSearch.cancel();
    state.query = '';
    if (input) input.value = '';
    state.results = [];
    state.activeIndex = -1;
    state.open = false;
    state.loading = false;
    state.error = '';
    state.selected = null;
    render();
  });

  render();

  return {
    getState: () => ({ ...state, results: [...state.results] }),
    destroy: () => {
      latestRequestId++;
      debouncedSearch.cancel();
    },
  };
}

if (typeof document !== 'undefined') {
  const app = document.querySelector('#search-app');
  if (app) mountAutocomplete(app);
}
