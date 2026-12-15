// Prebuilt simulated search API (`virtual:server`). No real network is used.
import { createServer } from 'virtual:server';

const TOPICS = [
  { id: 'closures', title: 'JavaScript Closures', category: 'Language', summary: 'Functions that remember lexical bindings from their outer scope.' },
  { id: 'debounce', title: 'Debouncing and Throttling', category: 'Performance', summary: 'Controlling how often expensive handlers fire during rapid user input.' },
  { id: 'async-await', title: 'Async and Await', category: 'Async', summary: 'Writing asynchronous Promise workflows in linear try/catch syntax.' },
  { id: 'abort-fetch', title: 'Fetch and Stale Requests', category: 'Web APIs', summary: 'Guarding against out-of-order network responses in live search UIs.' },
  { id: 'aria-combobox', title: 'ARIA Combobox Pattern', category: 'Accessibility', summary: 'Connecting an input, listbox, and aria-activedescendant for screen readers.' },
  { id: 'css-tokens', title: 'CSS Custom Properties', category: 'CSS & Design', summary: 'Sharing design tokens for color, spacing, and typography across stylesheets.' },
  { id: 'css-grid', title: 'CSS Grid Layout', category: 'CSS & Design', summary: 'Two-dimensional page and component layout with tracks and gaps.' },
  { id: 'event-delegation', title: 'Event Delegation', category: 'DOM', summary: 'Handling dynamic child interactions from a single parent listener.' },
  { id: 'http-status', title: 'HTTP Status Codes', category: 'Web & HTTP', summary: 'Communicating success, validation failures, and missing resources clearly.' },
  { id: 'web-storage', title: 'Web Storage API', category: 'Browser', summary: 'Persisting client state safely in localStorage with JSON validation.' },
];

export function createApp() {
  const app = createServer();

  app.get('/api/search', (req, res) => {
    const raw = String(req.query?.q ?? '').trim().toLowerCase();
    if (!raw) {
      res.json({ query: '', results: [] });
      return;
    }
    const matches = TOPICS
      .filter((item) => item.title.toLowerCase().includes(raw) || item.category.toLowerCase().includes(raw))
      .sort((a, b) => {
        const aStarts = a.title.toLowerCase().startsWith(raw) ? 0 : 1;
        const bStarts = b.title.toLowerCase().startsWith(raw) ? 0 : 1;
        return aStarts - bStarts || a.title.localeCompare(b.title);
      })
      .slice(0, 6);
    res.json({ query: raw, results: matches });
  });

  return app;
}

export const app = createApp();
