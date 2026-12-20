// Simulated task API (`virtual:server`). It runs in your browser: no real
// network is used. This file is provided; you build the React client.
import { createServer } from 'virtual:server';
import { ACTIVITY, TASKS } from '../shared/tasks.js';

const STATUSES = ['todo', 'doing', 'done'];

export function createApp() {
  const app = createServer();
  // Each app keeps its own copy, so moving a task never changes the seed data.
  const tasks = TASKS.map((task) => ({ ...task }));
  const find = (id) => tasks.find((task) => task.id === id);
  const publicTask = ({ locked, ...task }) => task;

  // GET /api/tasks → { tasks: [...] }
  app.get('/api/tasks', (req, res) => {
    res.json({ tasks: tasks.map(publicTask) });
  });

  // PATCH /api/tasks/TB-1 { status } → the updated task.
  // A locked task answers 409, so the board has to undo its optimistic move.
  app.patch('/api/tasks/:id', (req, res) => {
    const task = find(req.params.id);
    if (!task) return res.status(404).json({ error: `No task ${req.params.id}` });
    const status = req.body?.status;
    if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Status must be todo, doing or done' });
    if (task.locked) return res.status(409).json({ error: task.locked });
    task.status = status;
    res.json(publicTask(task));
  });

  // GET /api/tasks/TB-1/activity → { activity: [...] }
  app.get('/api/tasks/:id/activity', (req, res) => {
    if (!find(req.params.id)) return res.status(404).json({ error: `No task ${req.params.id}` });
    res.json({ activity: ACTIVITY[req.params.id] ?? [] });
  });

  return app;
}

export const app = createApp();
