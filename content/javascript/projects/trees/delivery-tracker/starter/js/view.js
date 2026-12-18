// Rendering helpers: they turn data into page elements and hold no state.
import { formatCheckedAt, formatEta, formatEvent, formatStatus } from './format.js';

export function renderResults(root, state) {
  const status = root.querySelector('#search-status');
  const list = root.querySelector('#results');
  const results = state.results ?? [];
  if (state.status === 'loading') status.textContent = 'Searching…';
  else if (state.status === 'error') status.textContent = state.error;
  else if (state.query && results.length === 0) status.textContent = 'No shipments match.';
  else status.textContent = '';
  list.replaceChildren(...results.map((shipment) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    const selected = shipment.id === state.selectedId;
    button.type = 'button';
    button.className = selected ? 'result is-selected' : 'result';
    button.dataset.id = shipment.id;
    button.setAttribute('aria-pressed', String(selected));
    button.textContent = `${shipment.id} · ${shipment.recipient} · ${formatStatus(shipment.status)}`;
    item.append(button);
    return item;
  }));
}

export function renderShipment(panel, shipment) {
  panel.querySelector('#detail-title').textContent = `${shipment.id} for ${shipment.recipient}`;
  const status = panel.querySelector('#detail-status');
  status.className = 'detail__status';
  status.textContent = `${formatStatus(shipment.status)} · ${shipment.city}`;
  panel.querySelector('#detail-eta').textContent = formatEta(shipment);
  panel.querySelector('#detail-checked').textContent = shipment.checkedAt ? formatCheckedAt(shipment.checkedAt) : '';
  panel.querySelector('#detail-events').replaceChildren(...shipment.events.map((event) => {
    const item = document.createElement('li');
    item.textContent = formatEvent(event);
    return item;
  }));
}

export function renderPanelMessage(panel, title, message, isError = false) {
  panel.querySelector('#detail-title').textContent = title;
  const status = panel.querySelector('#detail-status');
  status.className = isError ? 'detail__status is-error' : 'detail__status';
  status.textContent = message;
  panel.querySelector('#detail-eta').textContent = '';
  panel.querySelector('#detail-checked').textContent = '';
  panel.querySelector('#detail-events').replaceChildren();
}
