// Seed data for the simulated server. The board never imports this file directly.
export const TASKS = [
  { id: 'TB-1', title: 'Write release notes', status: 'todo', assignee: 'Ada' },
  { id: 'TB-2', title: 'Fix login redirect', status: 'doing', assignee: 'Sam' },
  { id: 'TB-3', title: 'Review onboarding copy', status: 'todo', assignee: 'Priya' },
  { id: 'TB-4', title: 'Rotate API keys', status: 'doing', assignee: 'Ada', locked: 'TB-4 is waiting for security review' },
  { id: 'TB-5', title: 'Archive old builds', status: 'done', assignee: 'Sam' },
];

export const ACTIVITY = {
  'TB-1': ['Ada created the task', 'Ada added a checklist'],
  'TB-2': ['Sam created the task', 'Sam moved it to Doing', 'Priya left a comment'],
  'TB-3': ['Priya created the task'],
  'TB-4': ['Ada created the task', 'Ada moved it to Doing', 'Security review requested'],
  'TB-5': ['Sam created the task', 'Sam moved it to Done'],
};
