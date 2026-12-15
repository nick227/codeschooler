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

  const state = {
    messages: [],
    typing: false,
    collapsed: false,
    unread: 0,
  };

  function render() {
    renderChatView({ messagesEl, typingEl, unreadBadge, chatBody, toggleButton }, state);
  }

  // Load GET /api/messages, handle optimistic submit -> POST /api/messages,
  // show typing indicator for REPLY_DELAY_MS, handle failed retry, and toggle minimize/unread.

  render();

  return {
    getState: () => ({ ...state, messages: [...state.messages] }),
    destroy: () => {},
  };
}

if (typeof document !== 'undefined') {
  const app = document.querySelector('#chat-app');
  if (app) mountChatWidget(app);
}
