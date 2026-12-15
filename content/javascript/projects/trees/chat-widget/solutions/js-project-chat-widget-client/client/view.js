export function renderChatView(elements, state) {
  const { messagesEl, typingEl, unreadBadge, chatBody, toggleButton } = elements;

  if (messagesEl) {
    messagesEl.replaceChildren();
    for (const msg of state.messages) {
      const li = document.createElement('li');
      li.className = `chat-msg chat-msg--${msg.sender}${msg.status === 'failed' ? ' chat-msg--failed' : ''}`;
      li.dataset.id = msg.id;

      const textNode = document.createTextNode(msg.text);
      li.appendChild(textNode);

      if (msg.status === 'sending' || msg.status === 'failed') {
        const meta = document.createElement('span');
        meta.className = 'chat-msg__meta';
        meta.textContent = msg.status === 'sending' ? 'Sending...' : 'Failed to send';
        li.appendChild(meta);
      }

      messagesEl.appendChild(li);
    }
  }

  if (typingEl) {
    typingEl.hidden = !state.typing;
  }

  if (unreadBadge) {
    unreadBadge.hidden = state.unread <= 0;
    unreadBadge.textContent = String(state.unread);
  }

  if (chatBody) {
    chatBody.hidden = state.collapsed;
  }

  if (toggleButton) {
    toggleButton.setAttribute('aria-expanded', state.collapsed ? 'false' : 'true');
    toggleButton.textContent = state.collapsed ? 'Open' : 'Minimize';
  }
}
