import { nextStatus } from './tasks.js';

const STATUS_NAMES = { todo: 'To do', doing: 'In progress', done: 'Done' };

export function cardLabel(task) {
  // Milestone 3: "#3 Set up the repo"
  return '';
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
  // Milestone 3: for every column (section[data-status]) put one card per
  // matching task into its .cards list, replacing old cards, and show how many
  // tasks it has in its .count.
}
