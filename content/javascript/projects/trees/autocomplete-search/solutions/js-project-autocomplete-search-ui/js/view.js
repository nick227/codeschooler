// DOM rendering for the autocomplete listbox, ARIA attributes, status, and selected card.
import { splitMatch } from './search.js';

export function renderAutocomplete(elements, state) {
  const {
    input,
    clearButton,
    status,
    listbox,
    selectedPanel,
    selectedCategory,
    selectedTitle,
    selectedSummary,
  } = elements;

  if (clearButton) {
    clearButton.hidden = state.query.length === 0;
  }

  const showList = state.open && state.results.length > 0;
  if (input) {
    input.setAttribute('aria-expanded', showList ? 'true' : 'false');
    if (showList && state.activeIndex >= 0 && state.activeIndex < state.results.length) {
      input.setAttribute('aria-activedescendant', `option-${state.activeIndex}`);
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  if (status) {
    if (state.error) {
      status.textContent = state.error;
    } else if (state.loading) {
      status.textContent = 'Searching...';
    } else if (state.query.trim() && state.open && state.results.length === 0) {
      status.textContent = `No matches for "${state.query.trim()}"`;
    } else if (showList) {
      const noun = state.results.length === 1 ? 'suggestion' : 'suggestions';
      status.textContent = `${state.results.length} ${noun} available`;
    } else {
      status.textContent = '';
    }
  }

  if (listbox) {
    listbox.replaceChildren();
    listbox.hidden = !showList;
    if (showList) {
      state.results.forEach((item, index) => {
        const li = document.createElement('li');
        li.id = `option-${index}`;
        li.className = 'search-box__option';
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', index === state.activeIndex ? 'true' : 'false');
        li.dataset.index = String(index);

        const label = document.createElement('span');
        const parts = splitMatch(item.title, state.query);
        if (parts.before) label.appendChild(document.createTextNode(parts.before));
        if (parts.match) {
          const mark = document.createElement('mark');
          mark.textContent = parts.match;
          label.appendChild(mark);
        }
        if (parts.after) label.appendChild(document.createTextNode(parts.after));

        const tag = document.createElement('span');
        tag.className = 'search-box__tag';
        tag.textContent = item.category;

        li.appendChild(label);
        li.appendChild(tag);
        listbox.appendChild(li);
      });
    }
  }

  if (selectedPanel) {
    selectedPanel.hidden = !state.selected;
    if (state.selected) {
      if (selectedCategory) selectedCategory.textContent = state.selected.category;
      if (selectedTitle) selectedTitle.textContent = state.selected.title;
      if (selectedSummary) selectedSummary.textContent = state.selected.summary;
    }
  }
}
