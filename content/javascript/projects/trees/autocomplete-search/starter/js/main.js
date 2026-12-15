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

  function render() {
    renderAutocomplete(
      { input, clearButton, status, listbox, selectedPanel, selectedCategory, selectedTitle, selectedSummary },
      state,
    );
  }

  // Wire debounced input search with stale-request protection,
  // keyboard navigation (ArrowDown, ArrowUp, Enter, Escape),
  // option clicks, and clear button.

  render();

  return {
    getState: () => ({ ...state, results: [...state.results] }),
    destroy: () => {},
  };
}

if (typeof document !== 'undefined') {
  const app = document.querySelector('#search-app');
  if (app) mountAutocomplete(app);
}
