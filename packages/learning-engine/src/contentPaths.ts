import { resolve } from 'path'

/** Absolute path to the repo `content/` directory. */
export const CONTENT_ROOT = resolve(__dirname, '../../../content')

/**
 * Relative directories under `content/` that the runtime curriculum loaders may read.
 * Anything else (especially `drafts/`) is non-runtime.
 */
export const RUNTIME_CONTENT_GLOBS = [
  'skills.yaml',
  'categories.yaml',
  'javascript/learn/tracks',
  'javascript/learn/sections',
  'javascript/learn/leetcode',
  'javascript/projects',
  'javascript/interview',
  'knowledge/javascript',
  'knowledge/lessons',
  'knowledge/subjects.yaml',
  'knowledge/assets',
  'interview',
  'community/featured.yaml',
  'community/announcements.yaml',
] as const

/** Tooling-only files under content/ (not learner-facing loaders). */
export const TOOLING_CONTENT_FILES = ['coverage-targets.yaml', 'coverage-baseline.yaml'] as const

export const NON_RUNTIME_CONTENT_TOP_LEVEL = ['drafts', '_templates'] as const
