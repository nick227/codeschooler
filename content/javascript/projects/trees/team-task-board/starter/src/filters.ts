import type { Status, Task } from './types.js'

/** The filter value that shows every assignee. */
export const EVERYONE = 'everyone'

/** The tasks in one column, for one assignee or EVERYONE. Never changes tasks. */
export function visibleTasks(tasks: readonly Task[], status: Status, assignee: string = EVERYONE): Task[] {
  // TODO (milestone 2): also keep only the chosen assignee's tasks.
  void assignee
  return tasks.filter((task) => task.status === status)
}

/** Each assignee once, in alphabetical order. */
export function assigneesOf(tasks: readonly Task[]): string[] {
  // TODO (milestone 2)
  void tasks
  return []
}
