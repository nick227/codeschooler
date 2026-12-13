import type { InterviewBlueprint, InterviewLength, InterviewMode, Seniority, BlueprintSection } from '@code-trainer/content-schema'
import type { ResolvedInterviewItem } from './content'
import { getInterviewBlueprint, getInterviewContent } from './content'

export interface InterviewOptions {
  blueprintId: string
  seniority: Seniority
  length: InterviewLength
  mode: InterviewMode
  hints: boolean
  /** Custom interviews only: the subjects the candidate chose. */
  subjects?: string[]
  /** Résumé-informed (docs/27 §8): set by the server, never by a client-held plan. */
  personalize?: boolean
}

export interface PlannedFollowUp { when: string; line?: string; itemId: string; itemRevision: number }
export interface PlannedStep {
  index: number
  sectionId: string
  itemId: string
  itemRevision: number
  followUps: PlannedFollowUp[]
}
export interface InterviewPlan {
  blueprintId: string
  blueprintRevision: number
  seed: string
  options: InterviewOptions
  steps: PlannedStep[]
  /** Résumé-informed questions and the opening built from the résumé (signed-in sessions only). */
  personal?: import('./personal').PersonalSnapshot
}

export class InterviewPlanError extends Error {
  constructor(message: string, readonly statusCode = 400) { super(message) }
}

/** FNV-1a string hash → mulberry32 generator: deterministic per seed. */
export function seededRandom(seed: string): () => number {
  let h = 0x811c9dc5
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 0x01000193) }
  let a = h >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(values: T[], random: () => number): T[] {
  const copy = [...values]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const held = copy[i] as T
    copy[i] = copy[j] as T
    copy[j] = held
  }
  return copy
}

const intersects = (a: readonly string[], b: readonly string[]) => a.some((value) => b.includes(value))

/**
 * Whether an item belongs in an interview about these languages and
 * technologies. Untagged items are language- or technology-independent and
 * always fit; tagged items must share at least one tag with the scope.
 */
export function inScope(item: Pick<ResolvedInterviewItem, 'languages' | 'technologies'>, scope: InterviewBlueprint['scope']): boolean {
  if (item.languages.length && !intersects(item.languages, scope.languages)) return false
  if (item.technologies.length && !intersects(item.technologies, scope.technologies)) return false
  return true
}

export function sectionMatches(item: ResolvedInterviewItem, section: BlueprintSection, options: Pick<InterviewOptions, 'seniority' | 'subjects'>, scope: InterviewBlueprint['scope']): boolean {
  if (item.followUpOf || item.retired) return false
  if (!inScope(item, scope)) return false
  if (!item.seniority.includes(options.seniority)) return false
  const select = section.select
  if (select.formats && !select.formats.includes(item.format)) return false
  // Factual items count as concept questions for kind filters.
  if (select.kinds) {
    const kind = item.format === 'choice' ? item.kind ?? 'concept' : item.format === 'factual' ? 'concept' : undefined
    if (!kind || !select.kinds.includes(kind)) return false
  }
  if (select.subjects && !intersects(item.subjects, select.subjects)) return false
  if (select.languages && !intersects(item.languages, select.languages)) return false
  if (select.technologies && !intersects(item.technologies, select.technologies)) return false
  if (options.subjects && options.subjects.length > 0 && !intersects(item.subjects, options.subjects)) return false
  return true
}

/** Round-robin across subjects so one subject cannot crowd out a section. */
function balancedPick(pool: ResolvedInterviewItem[], count: number, random: () => number): ResolvedInterviewItem[] {
  const groups = new Map<string, ResolvedInterviewItem[]>()
  for (const item of shuffle(pool, random)) {
    const key = item.subjects[0] ?? 'general'
    groups.set(key, [...(groups.get(key) ?? []), item])
  }
  const order = shuffle([...groups.keys()].sort(), random)
  const picked: ResolvedInterviewItem[] = []
  while (picked.length < count && order.some((key) => (groups.get(key)?.length ?? 0) > 0)) {
    for (const key of order) {
      const next = groups.get(key)?.shift()
      if (next && picked.length < count) picked.push(next)
    }
  }
  return picked
}

export interface PlanInput extends InterviewOptions {
  seed: string
  /** Item ids from the candidate's recent sessions: used only if nothing fresher fits. */
  recentItemIds?: readonly string[]
}

export function validateOptions(blueprint: InterviewBlueprint, options: InterviewOptions) {
  if (!blueprint.seniority.includes(options.seniority)) {
    throw new InterviewPlanError(`${blueprint.title} is not offered at ${options.seniority} level`)
  }
  if (options.subjects?.length) {
    const allowed = blueprint.customSubjects
    if (!allowed) throw new InterviewPlanError('This interview does not take custom subjects')
    const unknown = options.subjects.filter((subject) => !allowed.includes(subject))
    if (unknown.length) throw new InterviewPlanError(`Unknown subjects: ${unknown.join(', ')}`)
  }
}

/** Deterministic interview plan for a blueprint, options and seed (docs/25 §3.4). */
export function planInterview(input: PlanInput): InterviewPlan & { shortfall: Array<{ sectionId: string; missing: number }> } {
  const blueprint = getInterviewBlueprint(input.blueprintId)
  if (!blueprint) throw new InterviewPlanError(`Unknown interview ${input.blueprintId}`, 404)
  const options: InterviewOptions = {
    blueprintId: input.blueprintId, seniority: input.seniority, length: input.length, mode: input.mode, hints: input.hints,
    ...(input.subjects?.length ? { subjects: [...input.subjects].sort() } : {}),
  }
  validateOptions(blueprint, options)
  const { items } = getInterviewContent()
  const random = seededRandom(`${blueprint.id}@${blueprint.revision}:${input.seed}`)
  const recent = new Set(input.recentItemIds ?? [])
  const used = new Set<string>()
  const steps: PlannedStep[] = []
  const shortfall: Array<{ sectionId: string; missing: number }> = []
  const all = [...items.values()].sort((a, b) => a.id.localeCompare(b.id))

  // Sections share items, so fill the most constrained ones first (least spare
  // supply), then repair any shortfall by swapping, and finally present the
  // steps in the blueprint's own section order.
  const sections = blueprint.sections.filter((section) => section.count[input.length] > 0)
  const pools = new Map(sections.map((section) => [section.id, all.filter((item) => sectionMatches(item, section, options, blueprint.scope))]))
  const slack = (section: BlueprintSection) => pools.get(section.id)!.length - section.count[input.length]
  const order = [...sections].sort((a, b) => slack(a) - slack(b) || sections.indexOf(a) - sections.indexOf(b))
  const picks = new Map<string, ResolvedInterviewItem[]>()
  for (const section of order) {
    const count = section.count[input.length]
    const pool = pools.get(section.id)!.filter((item) => !used.has(item.id))
    const fresh = pool.filter((item) => !recent.has(item.id))
    const picked = balancedPick(fresh, count, random)
    if (picked.length < count) picked.push(...balancedPick(pool.filter((item) => !picked.includes(item)), count - picked.length, random))
    for (const item of picked) used.add(item.id)
    picks.set(section.id, picked)
  }
  for (const section of order) {
    const picked = picks.get(section.id)!
    const count = section.count[input.length]
    // Repair: take an item another section holds when that section has an unused replacement.
    let swapped = true
    while (picked.length < count && swapped) {
      swapped = false
      for (const other of sections) {
        if (other === section) continue
        const held = picks.get(other.id)!
        const index = held.findIndex((item) => sectionMatches(item, section, options, blueprint.scope))
        if (index < 0) continue
        const spare = shuffle(pools.get(other.id)!.filter((item) => !used.has(item.id)), random)[0]
        if (!spare) continue
        picked.push(held[index]!)
        held[index] = spare
        used.add(spare.id)
        swapped = true
        break
      }
    }
    if (picked.length < count) shortfall.push({ sectionId: section.id, missing: count - picked.length })
  }
  for (const section of sections) {
    for (const item of picks.get(section.id)!) {
      steps.push({
        index: steps.length,
        sectionId: section.id,
        itemId: item.id,
        itemRevision: item.revision,
        followUps: item.followUps.map((followUp) => ({
          when: followUp.when,
          ...(followUp.line ? { line: followUp.line } : {}),
          itemId: followUp.itemId,
          itemRevision: items.get(followUp.itemId)!.revision,
        })),
      })
    }
  }
  if (steps.length === 0) throw new InterviewPlanError('No questions match these options')
  return { blueprintId: blueprint.id, blueprintRevision: blueprint.revision, seed: input.seed, options, steps, shortfall }
}

/** Every item id a plan may record a response for: steps plus their declared follow-ups. */
export function planItemIds(plan: Pick<InterviewPlan, 'steps'>): Set<string> {
  const ids = new Set<string>()
  for (const step of plan.steps) {
    ids.add(step.itemId)
    for (const followUp of step.followUps) ids.add(followUp.itemId)
  }
  return ids
}
