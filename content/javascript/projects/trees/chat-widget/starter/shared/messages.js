// Shared message validation and simulated assistant reply rules.

export const MAX_MESSAGE_LENGTH = 300;

export function validateMessageText(text) {
  // Trim text; reject empty strings or strings longer than MAX_MESSAGE_LENGTH.
  // Return { valid, text, error }.
  return { valid: false, text: '', error: 'Not implemented' };
}

export function createAssistantReply(userText) {
  // Return a helpful reply based on keywords ('billing', 'password', 'status') or a default message.
  return '';
}
