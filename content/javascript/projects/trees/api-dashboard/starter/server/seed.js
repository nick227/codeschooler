// Starting data for the simulated database.
export const SEED = {
  services: [
    { id: 'api', name: 'Public API', status: 'operational', latencyMs: 120 },
    { id: 'auth', name: 'Sign-in', status: 'degraded', latencyMs: 480 },
    { id: 'search', name: 'Search', status: 'operational', latencyMs: 95 },
    { id: 'payments', name: 'Payments', status: 'outage', latencyMs: null },
  ],
};
