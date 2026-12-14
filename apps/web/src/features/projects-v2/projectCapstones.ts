export interface ProjectCapstone {
  title: string
  prompt: string
  ideas: string[]
}

export const PROJECT_CAPSTONES: Record<string, ProjectCapstone> = {
  'js-project-click-counter': {
    title: 'Extend it yourself (optional)',
    prompt: 'Try extending the counter without guided checks to practice working independently.',
    ideas: [
      'Add a custom step size selector (1, 5, 10) while keeping the count within bounds.',
      'Persist the current count in localStorage so refreshing the preview restores it.',
    ],
  },
  'js-project-filtered-list': {
    title: 'Extend it yourself (optional)',
    prompt: 'Build on the filter and sort pipeline on your own.',
    ideas: [
      'Highlight the matching search substring inside each rendered item.',
      'Add a second filter control (such as category or status) that composes with the search query.',
    ],
  },
  'js-project-http-toolkit': {
    title: 'Extend it yourself (optional)',
    prompt: 'Add resilience features to your request helper without guided checks.',
    ideas: [
      'Add an AbortController timeout option that cancels slow requests cleanly.',
      'Include a simple response cache for repeated GET requests to the same URL.',
    ],
  },
  'js-project-auth-app': {
    title: 'Extend it yourself (optional)',
    prompt: 'Extend the authentication flow on your own.',
    ideas: [
      'Add a sign-up form that registers a new user in the simulated server before signing in.',
      'Show inline password strength feedback before submitting credentials.',
    ],
  },
  'js-project-crud-app': {
    title: 'Extend it yourself (optional)',
    prompt: 'Expand the notes application beyond the guided milestones.',
    ideas: [
      'Add a search or tag filter that narrows the visible notes without losing unsaved edits.',
      'Add an undo banner when a note is deleted.',
    ],
  },
  'js-project-expense-tracker': {
    title: 'Extend it yourself (optional)',
    prompt: 'Extend the expense tracker with your own features.',
    ideas: [
      'Add a monthly budget limit and warn when total spending crosses 80% of the budget.',
      'Export the filtered expenses as a CSV download.',
    ],
  },
  'js-project-form-builder': {
    title: 'Extend it yourself (optional)',
    prompt: 'Extend the form validator and preview on your own.',
    ideas: [
      'Add a custom cross-field rule (such as matching password and confirm-password fields).',
      'Focus the first invalid input automatically when validation fails on submit.',
    ],
  },
  'js-project-shopping-cart': {
    title: 'Extend it yourself (optional)',
    prompt: 'Extend Corner Shop on your own without guided checks.',
    ideas: [
      'Enforce a minimum subtotal before a promo code discount applies and show a clear message if not met.',
      'Persist the cart lines in localStorage so reloading the preview keeps the shopper’s items.',
    ],
  },
  'js-project-task-board': {
    title: 'Extend it yourself (optional)',
    prompt: 'Add your own workflow improvements to the task board.',
    ideas: [
      'Add a priority filter or sort order within each column.',
      'Allow editing a task title inline after it has been created.',
    ],
  },
  'js-project-tip-calculator': {
    title: 'Extend it yourself (optional)',
    prompt: 'Extend the tip calculator on your own.',
    ideas: [
      'Add a "round up total to nearest dollar" toggle and show the adjusted tip percentage.',
      'Save the last used tip percentage and split count across reloads.',
    ],
  },
}
