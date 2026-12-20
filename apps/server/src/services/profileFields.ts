/** Public creator fields are validated independently of learning evidence. */
export interface CreatorFields {
  displayName?: string
  headline?: string | null
  bio?: string | null
  skills?: string[]
  links?: Partial<Record<'github' | 'youtube' | 'website' | 'x' | 'support', string>>
  featuredEntryId?: string | null
}

export function validateCreatorFields(input: CreatorFields): Record<string, unknown> {
  const data: Record<string, unknown> = {}
  for (const [key, limit] of [['displayName', 80], ['headline', 120], ['bio', 1000]] as const) {
    if (input[key] === undefined) continue
    const value = input[key]?.trim() ?? ''
    if (value.length > limit || (key === 'displayName' && !value)) throw { statusCode: 400, message: `${key} must be ${key === 'displayName' ? '1–' : 'at most '}${limit} characters` }
    data[key] = value || null
  }
  if (input.skills !== undefined) {
    const skills = input.skills.map((skill) => skill.trim())
    if (skills.length > 6 || skills.some((skill) => !skill || skill.length > 32 || /[\n\r]/.test(skill))) {
      throw { statusCode: 400, message: 'Choose up to six skills, each 1–32 characters' }
    }
    const seen = new Set<string>()
    data.skills = skills.filter((skill) => {
      const key = skill.toLowerCase()
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  }
  if (input.links !== undefined) {
    const links: Record<string, string> = {}
    for (const [key, raw] of Object.entries(input.links)) {
      if (!['github', 'youtube', 'website', 'x', 'support'].includes(key)) throw { statusCode: 400, message: 'Unknown profile link' }
      if (!raw.trim()) continue
      let url: URL
      try { url = new URL(raw.trim()) } catch { throw { statusCode: 400, message: `Use a complete https URL for ${key}` } }
      if (url.protocol !== 'https:' || url.username || url.password || raw.length > 2048) throw { statusCode: 400, message: `Use an https URL without credentials for ${key}` }
      links[key] = url.href
    }
    data.links = links
  }
  if (input.featuredEntryId !== undefined) data.featuredEntryId = input.featuredEntryId
  return data
}
