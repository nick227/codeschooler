import type { Challenge, InterviewProblem, Lesson, Section } from '@code-trainer/content-schema'

export const LEETCODE_SECTION_ID = 'leetcode-challenges'

/** Pedagogical lesson order inside the LeetCode Learn module. */
export const PATTERN_LESSON_ORDER = [
  'arrays-and-strings',
  'two-pointers',
  'hash-maps',
  'sliding-window',
  'stacks',
  'prefix-sums',
  'binary-search',
  'sorting',
  'intervals',
  'linked-lists',
  'binary-trees',
  'heaps',
  'bfs',
  'dfs',
  'graphs',
  'union-find',
  'topological-sort',
  'shortest-path',
  'dynamic-programming',
  'backtracking',
  'greedy',
  'design',
  'matrices',
] as const

export type LeetCodePattern = (typeof PATTERN_LESSON_ORDER)[number]

const PATTERN_TITLES: Record<string, string> = {
  'arrays-and-strings': 'Arrays & Strings',
  'two-pointers': 'Two Pointers',
  'hash-maps': 'Hash Maps',
  'sliding-window': 'Sliding Window',
  stacks: 'Stacks',
  'prefix-sums': 'Prefix Sums',
  'binary-search': 'Binary Search',
  sorting: 'Sorting',
  intervals: 'Intervals',
  'linked-lists': 'Linked Lists',
  'binary-trees': 'Binary Trees',
  heaps: 'Heaps & Priority Queues',
  bfs: 'Breadth-First Search',
  dfs: 'Depth-First Search',
  graphs: 'Graphs',
  'union-find': 'Union-Find',
  'topological-sort': 'Topological Sort',
  'shortest-path': 'Shortest Path',
  'dynamic-programming': 'Dynamic Programming',
  backtracking: 'Backtracking',
  greedy: 'Greedy',
  design: 'Design',
  matrices: 'Matrices',
}

const PROGRESSION_RANK: Record<string, number> = {
  intro: 0,
  standard: 1,
  transfer: 2,
  advanced: 3,
}

const DIFFICULTY_RANK: Record<string, number> = {
  beginner: 0,
  easy: 1,
  medium: 2,
  hard: 3,
}

/** Interview problem files that migrate into existing Learn modules (not LeetCode). */
export const FOUNDATIONAL_MIGRATIONS: ReadonlyArray<{
  file: string
  sectionId: string
  lessonId: string
  lessonTitle: string
  lessonSummary: string
}> = [
  {
    file: 'count-evens.yaml',
    sectionId: 'loops-and-iteration',
    lessonId: 'count-evens',
    lessonTitle: 'Count Even Numbers',
    lessonSummary: 'Count matching values while iterating an array.',
  },
  {
    file: 'max-value.yaml',
    sectionId: 'loops-and-iteration',
    lessonId: 'max-value',
    lessonTitle: 'Maximum Value',
    lessonSummary: 'Track a running maximum across an array scan.',
  },
  {
    file: 'find-index.yaml',
    sectionId: 'algorithms-and-problem-solving',
    lessonId: 'find-index',
    lessonTitle: 'Find the Target Index',
    lessonSummary: 'Independent linear-scan practice for locating a target.',
  },
  {
    file: 'reverse-array.yaml',
    sectionId: 'collections-and-objects',
    lessonId: 'reverse-array',
    lessonTitle: 'Reverse an Array',
    lessonSummary: 'Return a new array with values in reverse order.',
  },
  {
    file: 'running-sum.yaml',
    sectionId: 'algorithms-and-problem-solving',
    lessonId: 'running-sum',
    lessonTitle: 'Running Sum',
    lessonSummary: 'Build a prefix-sum array as an algorithms intro.',
  },
  {
    file: 'contains-duplicate.yaml',
    sectionId: 'data-structures',
    lessonId: 'contains-duplicate',
    lessonTitle: 'Contains Duplicate',
    lessonSummary: 'Use a Set to detect whether any value repeats.',
  },
  {
    file: 'char-frequency.yaml',
    sectionId: 'data-structures',
    lessonId: 'char-frequency',
    lessonTitle: 'Character Frequency',
    lessonSummary: 'Count characters with a Map or object tally.',
  },
  {
    file: 'move-zeros.yaml',
    sectionId: 'collections-and-objects',
    lessonId: 'move-zeros',
    lessonTitle: 'Move Zeros',
    lessonSummary: 'Partition an array so zeros move to the end.',
  },
  {
    file: 'sorted-squares.yaml',
    sectionId: 'collections-and-objects',
    lessonId: 'sorted-squares',
    lessonTitle: 'Sorted Squares',
    lessonSummary: 'Square sorted values and keep the result ordered.',
  },
  {
    file: 'transpose-matrix.yaml',
    sectionId: 'loops-and-iteration',
    lessonId: 'transpose-matrix',
    lessonTitle: 'Transpose Matrix',
    lessonSummary: 'Practice nested loops by flipping rows and columns.',
  },
  {
    file: 'is-anagram.yaml',
    sectionId: 'collections-and-objects',
    lessonId: 'is-anagram',
    lessonTitle: 'Valid Anagram',
    lessonSummary: 'Compare character inventories of two strings.',
  },
  {
    file: 'valid-parentheses.yaml',
    sectionId: 'data-structures',
    lessonId: 'valid-parentheses',
    lessonTitle: 'Valid Parentheses',
    lessonSummary: 'Apply a stack to match opening and closing brackets.',
  },
  {
    file: 'reverse-linked-list.yaml',
    sectionId: 'data-structures',
    lessonId: 'reverse-linked-list',
    lessonTitle: 'Reverse Linked List',
    lessonSummary: 'Rewire next pointers to reverse a singly linked list.',
  },
  {
    file: 'linked-list-cycle.yaml',
    sectionId: 'data-structures',
    lessonId: 'linked-list-cycle',
    lessonTitle: 'Linked List Cycle',
    lessonSummary: 'Detect a cycle with fast and slow pointers.',
  },
]

export function patternLessonTitle(pattern: string): string {
  return PATTERN_TITLES[pattern] ?? pattern.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
}

export function stampChallengeMeta(
  challenge: Challenge,
  meta: { pattern: string; difficulty: string; progression?: string },
): Challenge {
  const tags = new Set(challenge.tags ?? [])
  for (const tag of [...tags]) {
    if (tag.startsWith('pattern:') || tag.startsWith('difficulty:') || tag.startsWith('progression:')) {
      tags.delete(tag)
    }
  }
  tags.add(`pattern:${meta.pattern}`)
  tags.add(`difficulty:${meta.difficulty}`)
  if (meta.progression) tags.add(`progression:${meta.progression}`)
  return { ...challenge, tags: [...tags] }
}

export function readChallengeMeta(challenge: Challenge): {
  pattern?: string
  difficulty?: string
  progression?: string
} {
  const tags = challenge.tags ?? []
  const pick = (prefix: string) => tags.find((tag) => tag.startsWith(prefix))?.slice(prefix.length)
  return {
    pattern: pick('pattern:'),
    difficulty: pick('difficulty:'),
    progression: pick('progression:'),
  }
}

function sortProblems(problems: InterviewProblem[]): InterviewProblem[] {
  return [...problems].sort((a, b) => {
    const prog = (PROGRESSION_RANK[a.progression ?? 'standard'] ?? 1) - (PROGRESSION_RANK[b.progression ?? 'standard'] ?? 1)
    if (prog !== 0) return prog
    const diff = (DIFFICULTY_RANK[a.difficulty] ?? 1) - (DIFFICULTY_RANK[b.difficulty] ?? 1)
    if (diff !== 0) return diff
    return a.id.localeCompare(b.id)
  })
}

/** Build the Learn LeetCode section from InterviewProblem YAML documents. */
export function buildLeetCodeSection(problems: InterviewProblem[]): Section {
  if (problems.length === 0) {
    throw new Error('buildLeetCodeSection requires at least one problem')
  }

  const byPattern = new Map<string, InterviewProblem[]>()
  for (const problem of problems) {
    const list = byPattern.get(problem.pattern) ?? []
    list.push(problem)
    byPattern.set(problem.pattern, list)
  }

  const orderedPatterns = [
    ...PATTERN_LESSON_ORDER.filter((pattern) => byPattern.has(pattern)),
    ...[...byPattern.keys()].filter((pattern) => !(PATTERN_LESSON_ORDER as readonly string[]).includes(pattern)).sort(),
  ]

  const lessons: Lesson[] = orderedPatterns.map((pattern) => {
    const sorted = sortProblems(byPattern.get(pattern) ?? [])
    return {
      // Prefix avoids colliding with teaching lessons such as algorithms/binary-search.
      id: `leetcode-${pattern}`,
      revision: 1,
      title: patternLessonTitle(pattern),
      summary: `Practice ${patternLessonTitle(pattern).toLowerCase()} interview-style problems.`,
      challenges: sorted.map((problem) =>
        stampChallengeMeta(problem.challenge, {
          pattern: problem.pattern,
          difficulty: problem.difficulty,
          progression: problem.progression,
        }),
      ),
    }
  })

  return {
    id: LEETCODE_SECTION_ID,
    revision: 1,
    title: 'LeetCode Challenges',
    description:
      'Recognizable algorithmic interview practice organized by pattern. Pick any challenge — filtering by pattern and difficulty is available in the catalog.',
    lessons,
  }
}

/** Insert LeetCode immediately after Algorithms & Problem Solving. */
export function insertLeetCodeSectionId(sectionIds: string[]): string[] {
  if (sectionIds.includes(LEETCODE_SECTION_ID)) return sectionIds
  const algorithmsIndex = sectionIds.indexOf('algorithms-and-problem-solving')
  if (algorithmsIndex < 0) return [...sectionIds, LEETCODE_SECTION_ID]
  return [
    ...sectionIds.slice(0, algorithmsIndex + 1),
    LEETCODE_SECTION_ID,
    ...sectionIds.slice(algorithmsIndex + 1),
  ]
}
