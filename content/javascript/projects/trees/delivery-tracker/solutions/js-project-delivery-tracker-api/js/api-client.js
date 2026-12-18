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
  #fetch;
  #baseUrl;

  constructor({ fetch, baseUrl = '/api' } = {}) {
    if (typeof fetch !== 'function') throw new TypeError('ShipmentApi needs a fetch function');
    this.#fetch = fetch;
    this.#baseUrl = baseUrl;
  }

  /** Resolves to an array of shipment summaries. */
  async search(query, { signal } = {}) {
    const body = await this.#get(`/shipments?q=${encodeURIComponent(query)}`, signal);
    return body.results;
  }

  /** Resolves to one full shipment. */
  async get(id, { signal } = {}) {
    return this.#get(`/shipments/${encodeURIComponent(id)}`, signal);
  }

  async #get(path, signal) {
    const response = await this.#fetch(this.#baseUrl + path, { signal });
    const body = await response.json();
    if (!response.ok) throw new ApiError(response.status, body.error || `Request failed (${response.status})`);
    return body;
  }
}
