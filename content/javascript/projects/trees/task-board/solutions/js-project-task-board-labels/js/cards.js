import { nextStatus, tasksByStatus } from './tasks.js';

const STATUS_NAMES = { todo: 'To do', doing: 'In progress', done: 'Done' };

export function cardLabel(task) {
  return `#${task.id} ${task.title}`;
}

// Builds one card. Complete: read it to see the classes and data attributes.
export function createCard(task) {
  const card = document.createElement('li');
  card.className = 'card';
  const label = document.createElement('span');
  label.className = 'card-label';
  label.textContent = cardLabel(task);
  card.append(label);
  if (task.status !== 'done') {
    const move = document.createElement('button');
    move.setAttribute('type', 'button');
    move.className = 'move';
    move.dataset.id = String(task.id);
    move.textContent = 'Move →';
    move.setAttribute('aria-label', `Move "${task.title}" to ${STATUS_NAMES[nextStatus(task.status)]}`);
    card.append(move);
  }
  return card;
}

export function renderBoard(board, tasks) {
  for (const column of board.querySelectorAll('section[data-status]')) {
    const matching = tasksByStatus(tasks, column.dataset.status);
    column.querySelector('.cards').replaceChildren(...matching.map(createCard));
    column.querySelector('.count').textContent = String(matching.length);
  }
}
