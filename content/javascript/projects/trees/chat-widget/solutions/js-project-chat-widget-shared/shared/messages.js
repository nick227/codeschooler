export const MAX_MESSAGE_LENGTH = 300;

export function validateMessageText(text) {
  const cleaned = typeof text === 'string' ? text.trim() : '';
  if (!cleaned) {
    return { valid: false, text: '', error: 'Message cannot be empty' };
  }
  if (cleaned.length > MAX_MESSAGE_LENGTH) {
    return { valid: false, text: cleaned, error: `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer` };
  }
  return { valid: true, text: cleaned, error: null };
}

export function createAssistantReply(userText) {
  const lower = String(userText ?? '').toLowerCase();
  if (lower.includes('billing')) {
    return 'You can view invoices and update your card under Settings -> Billing.';
  }
  if (lower.includes('password')) {
    return 'Use the Forgot Password link on the sign-in page to receive a reset email.';
  }
  if (lower.includes('status')) {
    return 'All API and web services are currently operational.';
  }
  return 'Thanks for reaching out! A support engineer will follow up shortly.';
}
