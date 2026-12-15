import { bodyHtml } from 'virtual:project';
import { connect } from 'virtual:server';
import { activeCount, advance } from 'virtual:timers';
import { REPLY_DELAY_MS, mountChatWidget } from '../client/main.js';
import { renderChatView } from '../client/view.js';
import { createApp } from '../server/app.js';
import { createAssistantReply, validateMessageText } from '../shared/messages.js';

const flushMicrotasks = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

export function testSharedMessageRules() {
  const empty = validateMessageText('   ');
  const tooLong = validateMessageText('a'.repeat(301));
  const ok = validateMessageText('  Check billing status  ');
  return {
    emptyValid: empty.valid,
    longValid: tooLong.valid,
    okText: ok.text,
    billingReply: createAssistantReply('billing question').includes('Billing'),
    defaultReply: createAssistantReply('hello').length > 0,
  };
}

export async function testServerChatRoutes() {
  const app = createApp();
  connect(app, { log: false });
  const initial = await (await fetch('/api/messages')).json();
  const bad = await fetch('/api/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text: '   ' }),
  });
  const goodRes = await fetch('/api/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text: 'Reset password please' }),
  });
  const good = await goodRes.json();
  const after = await (await fetch('/api/messages')).json();
  return {
    initialCount: initial.messages.length,
    badStatus: bad.status,
    goodStatus: goodRes.status,
    replyHasPassword: good.reply.text.toLowerCase().includes('password'),
    afterCount: after.messages.length,
  };
}

export async function testChatWidgetFlow() {
  const app = createApp();
  connect(app, { log: false });

  const root = document.getElementById('preview-root');
  root.innerHTML = bodyHtml();
  const host = root.querySelector('#chat-app');
  const controller = mountChatWidget(host);
  try {
    await flushMicrotasks();
    const initialItems = host.querySelectorAll('.chat-msg').length;

    const input = host.querySelector('#chat-input');
    input.value = 'Check billing';
    host.querySelector('#chat-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    const optimisticCount = host.querySelectorAll('.chat-msg').length;

    await flushMicrotasks();
    const typingVisible = host.querySelector('#typing-indicator').hidden === false;

    host.querySelector('#toggle-panel').click();
    advance(REPLY_DELAY_MS);
    const unreadAfterReply = host.querySelector('#unread-badge').textContent.trim();

    host.querySelector('#toggle-panel').click();
    const unreadAfterOpen = host.querySelector('#unread-badge').hidden;
    const finalCount = host.querySelectorAll('.chat-msg').length;

    return {
      initialItems,
      optimisticCount,
      typingVisible,
      unreadAfterReply,
      unreadAfterOpen,
      finalCount,
      timersLeft: activeCount(),
    };
  } finally {
    controller.destroy();
  }
}

export async function testFailedSendState() {
  const root = document.getElementById('preview-root');
  root.innerHTML = bodyHtml();
  const host = root.querySelector('#chat-app');
  const controller = mountChatWidget(host, {
    fetchFn: async (_url, init) => {
      if (init?.method === 'POST') throw new Error('Network down');
      return { ok: true, json: async () => ({ messages: [] }) };
    },
  });
  try {
    await flushMicrotasks();
    host.querySelector('#chat-input').value = 'Offline test';
    host.querySelector('#chat-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await flushMicrotasks();
    return {
      failedCount: host.querySelectorAll('.chat-msg--failed').length,
      timersLeft: activeCount(),
    };
  } finally {
    controller.destroy();
  }
}
