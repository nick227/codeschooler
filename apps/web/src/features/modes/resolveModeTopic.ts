import { topicFromSkills } from '../../utils/skillCategories'

type Mode = 'project' | 'interview' | 'knowledge'

export interface TopicSourceItem {
  topic?: string
  pattern?: string
  skills?: string[]
}

/** Resolve left-rail topic id even when the API omits `topic`. */
export function resolveModeTopic(mode: Mode, item: TopicSourceItem): string {
  if (item.topic) return item.topic
  if (mode === 'interview' && item.pattern) return item.pattern
  if (item.skills && item.skills.length > 0) return topicFromSkills(item.skills)
  return 'general'
}
