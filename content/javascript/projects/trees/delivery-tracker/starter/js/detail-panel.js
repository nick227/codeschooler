// Milestone 4: a panel with a lifecycle: idle → running → disposed.
import { renderPanelMessage, renderShipment } from './view.js';

export const REFRESH_MS = 5000;

export class ShipmentPanel {
  constructor(root, { api, scheduler, shipmentId, onClose = () => {} } = {}) {
    // TODO: require root, api, scheduler and shipmentId.
  }

  /** 'idle', 'running' or 'disposed'. */
  get state() {
    return 'idle';
  }

  /** Shows the panel, sets up its buttons, loads the shipment and schedules refreshes. */
  start() {
    // TODO: register the button listeners, load the shipment and schedule a refresh.
  }

  /** Loads the shipment again and cancels a refresh that is still in progress. */
  async refresh() {
    // TODO: abort the previous refresh, then load the shipment with a new AbortController.
  }

  /** Releases everything the panel owns. Safe to call more than once. */
  dispose() {
    // TODO: stop the listeners, the request and the refresh, then hide the panel.
  }
}
