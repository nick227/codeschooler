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
  let nextNum = issues.length + 1;
  const auth = requireApiKey(options.apiKey || 'dev-key-1');

  app.use(requestTracer(traces));

  app.get('/api/issues', (req, res) => {
    const statusFilter = req.query?.status;
    const severityFilter = req.query?.severity;
    const filtered = issues.filter((item) => {
      if (statusFilter && item.status !== statusFilter) return false;
      if (severityFilter && item.severity !== severityFilter) return false;
      return true;
    });
    const { page, limit } = parsePagination(req.query);
    const start = (page - 1) * limit;
    res.json({
      issues: filtered.slice(start, start + limit),
      total: filtered.length,
      page,
      limit,
    });
  });

  app.get('/api/issues/:id', (req, res) => {
    const issue = issues.find((item) => item.id === req.params.id);
    if (!issue) {
      res.status(404).json({ error: 'Issue not found' });
      return;
    }
    res.json({ issue });
  });

  app.post('/api/issues', auth, (req, res) => {
    const check = validateIssueInput(req.body, { partial: false });
    if (!check.valid) {
      res.status(422).json({ error: 'Validation failed', errors: check.errors });
      return;
    }
    const created = { id: `iss-${nextNum++}`, ...check.data };
    issues.push(created);
    res.status(201).json({ issue: created });
  });

  app.patch('/api/issues/:id', auth, (req, res) => {
    const issue = issues.find((item) => item.id === req.params.id);
    if (!issue) {
      res.status(404).json({ error: 'Issue not found' });
      return;
    }
    const check = validateIssueInput(req.body, { partial: true });
    if (!check.valid) {
      res.status(422).json({ error: 'Validation failed', errors: check.errors });
      return;
    }
    Object.assign(issue, check.data);
    res.json({ issue: { ...issue } });
  });

  app.delete('/api/issues/:id', auth, (req, res) => {
    const idx = issues.findIndex((item) => item.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Issue not found' });
      return;
    }
    const [removed] = issues.splice(idx, 1);
    res.json({ deleted: true, id: removed.id });
  });

  return app;
}

export const app = createApp();
