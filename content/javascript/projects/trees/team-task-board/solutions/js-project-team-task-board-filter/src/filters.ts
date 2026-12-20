import type { Status, Task } from './types.js'

/** The filter value that shows every assignee. */
export const EVERYONE = 'everyone'

/** The tasks in one column, for one assignee or EVERYONE. Never changes tasks. */
export function visibleTasks(tasks: readonly Task[], status: Status, assignee: string = EVERYONE): Task[] {
  return tasks.filter((task) => task.status === status && (assignee === EVERYONE || task.assignee === assignee))
}

/** Each assignee once, in alphabetical order. */
export function assigneesOf(tasks: readonly Task[]): string[] {
  return [...new Set(tasks.map((task) => task.assignee))].sort()
}
