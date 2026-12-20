import { PATTERN_NAMES } from './skills'

const CATEGORY_NAMES: Record<string, string> = {
  'javascript.introduction': 'Introduction',
  'javascript.fundamentals': 'Fundamentals',
  'javascript.collections': 'Collections',
  'javascript.control_flow': 'Control Flow',
  'javascript.modern_es6': 'Modern JS',
  'javascript.advanced': 'Advanced JS',
  'javascript.async': 'Async',
  'dom.manipulation': 'DOM',
  'engineering.practices': 'Practices',
  'engineering.architecture': 'Architecture',
  'engineering.testing': 'Testing',
  'engineering.http': 'Web & HTTP',
  'engineering.data': 'Data',
  'engineering.performance': 'Performance',
  'algorithms.patterns': 'Algorithms',
  'engineering.debugging': 'Debugging',
  'typescript.fundamentals': 'TypeScript',
  'react.fundamentals': 'React',
  'engineering.backend': 'Backend',
  'engineering.tooling': 'Tooling',
  general: 'General',
}

/** Display label for a catalog topic id (skill category or interview pattern). */
export function topicDisplayName(topicId: string): string {
  return CATEGORY_NAMES[topicId]
    ?? PATTERN_NAMES[topicId]
    ?? topicId.split(/[.-]/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
}
