import { createServer } from 'virtual:server';
import { createAssistantReply, validateMessageText } from '../shared/messages.js';

export function createApp(initialMessages = [
  { id: 'm-1', sender: 'assistant', text: 'Welcome! Ask about billing, password resets, or system status.', status: 'sent' },
]) {
  const app = createServer();
  const messages = initialMessages.map((m) => ({ ...m }));
  let seq = messages.length + 1;

  app.get('/api/messages', (_req, res) => {
    res.json({ messages: messages.map((m) => ({ ...m })) });
  });

  app.post('/api/messages', (req, res) => {
    const check = validateMessageText(req.body?.text);
    if (!check.valid) {
      res.status(422).json({ error: check.error });
      return;
    }
    const userMessage = { id: `m-${seq++}`, sender: 'user', text: check.text, status: 'sent' };
    const reply = { id: `m-${seq++}`, sender: 'assistant', text: createAssistantReply(check.text), status: 'sent' };
    messages.push(userMessage, reply);
    res.status(201).json({ userMessage, reply });
  });

  return app;
}

export const app = createApp();
