// Team Task Board checks. Components get a fake API whose answers arrive on
// the deterministic clock, so loading, moving and cancelling are exact.
import { createElement as h, useState } from 'react';
import { TaskApiContext } from '../src/api.js';
import { Board } from '../src/Board.js';
import { TaskDetail } from '../src/TaskDetail.js';
import { AssigneeFilter } from '../src/AssigneeFilter.js';
import { boardReducer, INITIAL_BOARD } from '../src/boardReducer.js';
import { assigneesOf, visibleTasks, EVERYONE } from '../src/filters.js';

const SEED = [
  { id: 'TB-1', title: 'Write release notes', status: 'todo', assignee: 'Ada' },
  { id: 'TB-2', title: 'Fix login redirect', status: 'doing', assignee: 'Sam' },
  { id: 'TB-3', title: 'Review onboarding copy', status: 'todo', assignee: 'Priya' },
  { id: 'TB-4', title: 'Rotate API keys', status: 'doing', assignee: 'Ada', locked: 'TB-4 is waiting for security review' },
  { id: 'TB-5', title: 'Archive old builds', status: 'done', assignee: 'Sam' },
];
const ACTIVITY = {
  'TB-1': { delayMs: 300, entries: ['Ada created the task', 'Ada added a checklist'] },
  'TB-2': { delayMs: 100, entries: ['Sam created the task', 'Sam moved it to Doing', 'Priya left a comment'] },
};
const publicTask = ({ locked, ...task }) => ({ ...task });

/** Answers after ms on the deterministic clock; an aborted signal rejects with an AbortError, like fetch. */
function later(ms, signal, answer) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(answer()), ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('The request was cancelled.', 'AbortError'));
    });
  });
}

function fakeApi({ listDelay = 100, listError = null, moveDelay = 300 } = {}) {
  const tasks = SEED.map((task) => ({ ...task }));
  return {
    list: (signal) => later(listDelay, signal, () => (listError ? { ok: false, error: listError } : { ok: true, value: tasks.map(publicTask) })),
    move: (id, status) => later(moveDelay, undefined, () => {
      const task = tasks.find((item) => item.id === id);
      if (!task) return { ok: false, error: `No task ${id}` };
      if (task.locked) return { ok: false, error: task.locked };
      task.status = status;
      return { ok: true, value: publicTask(task) };
    }),
    activity: (id, signal) => {
      const record = ACTIVITY[id] ?? { delayMs: 200, entries: [] };
      return later(record.delayMs, signal, () => ({ ok: true, value: [...record.entries] }));
    },
  };
}

/** Wraps a component in a provider whose fake API lives as long as the component. */
function withApi(options, Component) {
  return function WithFakeApi(props) {
    const [api] = useState(() => fakeApi(options));
    return h(TaskApiContext.Provider, { value: api }, h(Component, props));
  };
}

export const BoardApp = withApi({}, Board);
export const BoardLoadFails = withApi({ listError: 'Server error' }, Board);
export const Detail = withApi({}, TaskDetail);
export { AssigneeFilter };

// Milestone 2 — pure filters
export function filterResults() {
  const tasks = SEED.map(publicTask);
  const before = JSON.stringify(tasks);
  return {
    samDoing: visibleTasks(tasks, 'doing', 'Sam').map((task) => task.id),
    everyoneTodo: visibleTasks(tasks, 'todo', EVERYONE).map((task) => task.id),
    adaDone: visibleTasks(tasks, 'done', 'Ada').map((task) => task.id),
    assignees: assigneesOf(tasks),
    unchanged: JSON.stringify(tasks) === before,
  };
}

// Milestone 3 — the reducer returns new state and never changes the old one
export function reducerResults() {
  const ready = boardReducer(INITIAL_BOARD, { type: 'loaded', tasks: SEED.map(publicTask) });
  const before = JSON.stringify(ready);
  const moved = boardReducer(ready, { type: 'moved', id: 'TB-1', status: 'doing' });
  const failed = boardReducer(moved, { type: 'moveFailed', id: 'TB-1', status: 'todo', error: 'Locked' });
  return {
    oldStateUnchanged: JSON.stringify(ready) === before,
    newTasksArray: moved.tasks !== ready.tasks,
    movedStatus: moved.tasks.find((task) => task.id === 'TB-1')?.status,
    restoredStatus: failed.tasks.find((task) => task.id === 'TB-1')?.status,
    notice: failed.notice,
  };
}
