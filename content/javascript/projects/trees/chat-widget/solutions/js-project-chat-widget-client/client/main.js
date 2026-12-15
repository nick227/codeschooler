import { validateMessageText } from '../shared/messages.js';
import { renderChatView } from './view.js';

export const REPLY_DELAY_MS = 400;

export function mountChatWidget(root, options = {}) {
  const messagesEl = root.querySelector('#chat-messages');
  const typingEl = root.querySelector('#typing-indicator');
  const unreadBadge = root.querySelector('#unread-badge');
  const chatBody = root.querySelector('#chat-body');
  const toggleButton = root.querySelector('#toggle-panel');
  const form = root.querySelector('#chat-form');
  const input = root.querySelector('#chat-input');
  const fetchFn = options.fetchFn || fetch;

  const state = {
    messages: [],
    typing: false,
    collapsed: false,
    unread: 0,
  };

  let tempSeq = 1;
  const timers = new Set();

  function render() {
    renderChatView({ messagesEl, typingEl, unreadBadge, chatBody, toggleButton }, state);
  }

  async function loadHistory() {
    try {
      const res = await fetchFn('/api/messages');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.messages)) {
        state.messages = data.messages;
        render();
      }
    } catch {
      // Keep empty list if history fails to load.
    }
  }

  async function sendText(rawText) {
    const check = validateMessageText(rawText);
    if (!check.valid) return;

    const optimistic = { id: `tmp-${tempSeq++}`, sender: 'user', text: check.text, status: 'sending' };
    state.messages.push(optimistic);
    if (input) input.value = '';
    render();

    try {
      const res = await fetchFn('/api/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: check.text }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = await res.json();
      optimistic.id = payload.userMessage.id;
      optimistic.status = 'sent';
      state.typing = true;
      render();

      const timerId = setTimeout(() => {
        timers.delete(timerId);
        state.typing = false;
        state.messages.push(payload.reply);
        if (state.collapsed) state.unread += 1;
        render();
      }, REPLY_DELAY_MS);
      timers.add(timerId);
    } catch {
      optimistic.status = 'failed';
      render();
    }
  }

  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    void sendText(input?.value ?? '');
  });

  toggleButton?.addEventListener('click', () => {
    state.collapsed = !state.collapsed;
    if (!state.collapsed) state.unread = 0;
    render();
  });

  render();
  void loadHistory();

  return {
    getState: () => ({ ...state, messages: [...state.messages] }),
    destroy: () => {
      for (const id of timers) clearTimeout(id);
      timers.clear();
    },
  };
}

if (typeof document !== 'undefined') {
  const app = document.querySelector('#chat-app');
  if (app) mountChatWidget(app);
}
