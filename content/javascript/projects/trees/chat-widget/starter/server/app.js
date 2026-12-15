// Simulated backend (`virtual:server`) for chat history and replies.
import { createServer } from 'virtual:server';
import { createAssistantReply, validateMessageText } from '../shared/messages.js';

export function createApp(initialMessages = [
  { id: 'm-1', sender: 'assistant', text: 'Welcome! Ask about billing, password resets, or system status.', status: 'sent' },
]) {
  const app = createServer();
  const messages = initialMessages.map((m) => ({ ...m }));

  // Implement GET /api/messages -> { messages }
  // Implement POST /api/messages -> validate { text }, store user message + assistant reply, return 201 { userMessage, reply } or 422 { error }.

  return app;
}

export const app = createApp();
