import { patternDisplayName } from '../../utils/skills'

const DIFFICULTIES = ['easy', 'medium', 'hard'] as const

export function LeetCodeCatalogFilters({
  patterns,
  pattern,
  difficulty,
  onPatternChange,
  onDifficultyChange,
}: {
  patterns: string[]
  pattern: string
  difficulty: string
  onPatternChange: (value: string) => void
  onDifficultyChange: (value: string) => void
}) {
  return (
    <div className="leetcode-filters" role="group" aria-label="LeetCode filters">
      <label className="leetcode-filter">
        <span className="leetcode-filter-label">Pattern</span>
        <select
          value={pattern}
          onChange={(event) => onPatternChange(event.target.value)}
          aria-label="Filter by pattern"
        >
          <option value="">All patterns</option>
          {patterns.map((id) => (
            <option key={id} value={id}>{patternDisplayName(id)}</option>
          ))}
        </select>
      </label>
      <label className="leetcode-filter">
        <span className="leetcode-filter-label">Difficulty</span>
        <select
          value={difficulty}
          onChange={(event) => onDifficultyChange(event.target.value)}
          aria-label="Filter by difficulty"
        >
          <option value="">All difficulties</option>
          {DIFFICULTIES.map((id) => (
            <option key={id} value={id}>{id}</option>
          ))}
        </select>
      </label>
    </div>
  )
}
