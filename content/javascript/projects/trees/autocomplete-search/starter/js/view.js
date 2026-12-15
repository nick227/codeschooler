// DOM rendering for the autocomplete listbox, ARIA attributes, status, and selected card.
import { splitMatch } from './search.js';

export function renderAutocomplete(elements, state) {
  // Render state.results into elements.listbox (using splitMatch + <mark> safely),
  // update input aria-expanded & aria-activedescendant,
  // update status text (loading / error / no matches / result count),
  // and show selectedPanel when state.selected is set.
}
