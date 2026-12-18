// Milestone 1: a client for the shipment API that receives its fetch function.

/** A response the API answered with an error status (404, 500, ...). */
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export class ShipmentApi {
  // TODO: keep the injected fetch function and base URL in private fields.

  constructor({ fetch, baseUrl = '/api' } = {}) {
    // TODO: throw a TypeError that names `fetch` when it is not a function.
  }

  /** Resolves to an array of shipment summaries. */
  async search(query, { signal } = {}) {
    // TODO: GET `${baseUrl}/shipments?q=<encoded query>`, passing the signal.
    return [];
  }

  /** Resolves to one full shipment. */
  async get(id, { signal } = {}) {
    // TODO: GET `${baseUrl}/shipments/<encoded id>`, passing the signal.
    return null;
  }
}
