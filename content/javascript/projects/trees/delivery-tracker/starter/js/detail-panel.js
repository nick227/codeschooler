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

  /** Shows the panel, wires its buttons, loads the shipment and schedules refreshes. */
  start() {
    // TODO
  }

  /** Loads the shipment again, cancelling a refresh that is still in flight. */
  async refresh() {
    // TODO
  }

  /** Releases everything the panel owns. Safe to call more than once. */
  dispose() {
    // TODO
  }
}
