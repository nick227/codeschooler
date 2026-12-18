// Milestone 4: a panel with a lifecycle: idle → running → disposed.
import { renderPanelMessage, renderShipment } from './view.js';

export const REFRESH_MS = 5000;

export class ShipmentPanel {
  #root;
  #api;
  #scheduler;
  #shipmentId;
  #onClose;
  #state = 'idle';
  #lifetime = new AbortController();
  #request = null;
  #stopRefresh = null;

  constructor(root, { api, scheduler, shipmentId, onClose = () => {} } = {}) {
    if (!root) throw new TypeError('ShipmentPanel needs a root element');
    if (!api) throw new TypeError('ShipmentPanel needs an api');
    if (!scheduler) throw new TypeError('ShipmentPanel needs a scheduler');
    if (!shipmentId) throw new TypeError('ShipmentPanel needs a shipmentId');
    this.#root = root;
    this.#api = api;
    this.#scheduler = scheduler;
    this.#shipmentId = shipmentId;
    this.#onClose = onClose;
  }

  /** 'idle', 'running' or 'disposed'. */
  get state() {
    return this.#state;
  }

  /** Shows the panel, wires its buttons, loads the shipment and schedules refreshes. */
  start() {
    if (this.#state === 'disposed') throw new Error('ShipmentPanel was disposed; create a new one');
    if (this.#state === 'running') return;
    this.#state = 'running';
    // Every listener shares the panel's lifetime signal, so one abort removes them all.
    const { signal } = this.#lifetime;
    this.#root.querySelector('[data-action=refresh]').addEventListener('click', () => this.refresh(), { signal });
    this.#root.querySelector('[data-action=close]').addEventListener('click', () => this.#onClose(), { signal });
    this.#stopRefresh = this.#scheduler.every(REFRESH_MS, () => this.refresh());
    renderPanelMessage(this.#root, this.#shipmentId, 'Loading…');
    this.#root.hidden = false;
    this.refresh();
  }

  /** Loads the shipment again, cancelling a refresh that is still in flight. */
  async refresh() {
    if (this.#state !== 'running') return;
    this.#request?.abort();
    const request = new AbortController();
    this.#request = request;
    try {
      const shipment = await this.#api.get(this.#shipmentId, { signal: request.signal });
      if (request !== this.#request) return;
      renderShipment(this.#root, shipment);
    } catch (error) {
      if (error.name === 'AbortError' || request !== this.#request) return;
      renderPanelMessage(this.#root, this.#shipmentId, error.message, true);
    }
  }

  /** Releases everything the panel owns. Safe to call more than once. */
  dispose() {
    if (this.#state === 'disposed') return;
    this.#state = 'disposed';
    this.#lifetime.abort();
    this.#request?.abort();
    this.#request = null;
    this.#stopRefresh?.();
    this.#stopRefresh = null;
    this.#root.hidden = true;
  }
}
