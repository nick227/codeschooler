// Simulated backend (`virtual:server`). Build the /api/issues REST routes here.
import { createServer } from 'virtual:server';
import { requireApiKey, requestTracer } from './middleware.js';
import { parsePagination, validateIssueInput } from './validate.js';

export const DEFAULT_ISSUES = [
  { id: 'iss-1', title: 'Header overlaps mobile menu', severity: 'high', status: 'open' },
  { id: 'iss-2', title: 'Add CSV export button', severity: 'low', status: 'open' },
  { id: 'iss-3', title: 'Cache profile avatar URLs', severity: 'medium', status: 'closed' },
];

export function createApp(initialIssues = DEFAULT_ISSUES, options = {}) {
  const app = createServer();
  const issues = initialIssues.map((item) => ({ ...item }));
  const traces = options.traces || [];

  app.use(requestTracer(traces));

  // Implement:
  // GET /api/issues (filter by status/severity + paginate)
  // GET /api/issues/:id (200 { issue } or 404 { error: 'Issue not found' })
  // POST /api/issues (requireApiKey, validate, 201 { issue } or 422)
  // PATCH /api/issues/:id (requireApiKey, validate partial, 200 / 404 / 422)
  // DELETE /api/issues/:id (requireApiKey, 200 { deleted: true, id } or 404)

  return app;
}

export const app = createApp();
