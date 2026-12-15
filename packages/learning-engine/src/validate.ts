import { existsSync, readFileSync } from 'fs'
import { join } from 'path'
import { lessonQuestionIds } from '@code-trainer/content-schema'
import type { CurriculumCategory, Challenge, InterviewProblem, KnowledgeAsset, KnowledgeLesson, KnowledgeLibrary, Project, Question, QuizSet, Section, Skill, Track } from '@code-trainer/content-schema'
import { CONTENT_ROOT } from './contentPaths'
import { getInterviewContent } from './interview/content'
import { validateApplicationProject } from './projectApplications'
import {
  loadAllInterviewProblems,
  loadAllProjects,
  loadAllQuizSets,
  loadAllKnowledgeLessons,
  loadKnowledgeAssets,
  loadKnowledgeLibrary,
  loadAllSections,
  loadAllTracks,
  loadCategories,
  loadSkills,
} from './loader'

export interface ContentCatalog {
  skills: Skill[]
  categories: CurriculumCategory[]
  tracks: Track[]
  sections: Section[]
  projects: Project[]
  interviewProblems: InterviewProblem[]
  quizSets: QuizSet[]
  /** Knowledge lessons, library and assets (docs/33); optional so fixtures that predate them stay valid. */
  knowledgeLessons?: KnowledgeLesson[]
  knowledgeLibrary?: KnowledgeLibrary
  knowledgeAssets?: KnowledgeAsset[]
  /** Interview subject ids a lesson may link to. */
  interviewSubjectIds?: string[]
}

function duplicates(values: string[]): string[] {
  const seen = new Set<string>()
  const duplicateValues = new Set<string>()
  for (const value of values) {
    if (seen.has(value)) duplicateValues.add(value)
    seen.add(value)
  }
  return [...duplicateValues].sort()
}

function reportDuplicates(kind: string, ids: string[], errors: string[]) {
  for (const id of duplicates(ids)) errors.push(`Duplicate ${kind} id "${id}"`)
}

function validateSkillGraph(skills: Skill[], errors: string[]) {
  const skillIds = new Set(skills.map((skill) => skill.id))
  const identityOwners = new Map<string, string>()

  for (const skill of skills) {
    for (const identity of [skill.id, ...skill.aliases]) {
      const owner = identityOwners.get(identity)
      if (owner && owner !== skill.id) {
        errors.push(`Skill identity "${identity}" is shared by "${owner}" and "${skill.id}"`)
      } else {
        identityOwners.set(identity, skill.id)
      }
    }

    for (const prerequisite of skill.prerequisites) {
      if (!skillIds.has(prerequisite)) {
        errors.push(`Skill "${skill.id}" references missing prerequisite "${prerequisite}"`)
      }
      if (prerequisite === skill.id) {
        errors.push(`Skill "${skill.id}" cannot require itself`)
      }
    }

    if (skill.replacementId) {
      if (!skill.deprecated) {
        errors.push(`Skill "${skill.id}" has a replacement but is not deprecated`)
      }
      if (!skillIds.has(skill.replacementId)) {
        errors.push(`Skill "${skill.id}" references missing replacement "${skill.replacementId}"`)
      }
      if (skill.replacementId === skill.id) {
        errors.push(`Skill "${skill.id}" cannot replace itself`)
      }
    }
  }

  const states = new Map<string, 'visiting' | 'visited'>()
  const byId = new Map(skills.map((skill) => [skill.id, skill]))
  function visit(id: string, path: string[]) {
    if (states.get(id) === 'visited') return
    if (states.get(id) === 'visiting') {
      errors.push(`Skill prerequisite cycle: ${[...path, id].join(' -> ')}`)
      return
    }
    states.set(id, 'visiting')
    const skill = byId.get(id)
    for (const prerequisite of skill?.prerequisites ?? []) {
      if (byId.has(prerequisite)) visit(prerequisite, [...path, id])
    }
    states.set(id, 'visited')
  }
  for (const skill of skills) visit(skill.id, [])
}

export function validateCatalog(catalog: ContentCatalog): string[] {
  const errors: string[] = []
  const { skills, categories, tracks, sections, projects, interviewProblems, quizSets } = catalog
  const skillIds = new Set(skills.map((skill) => skill.id))
  const categoryIds = new Set(categories.map((category) => category.id))
  const sectionIds = new Set(sections.map((section) => section.id))

  reportDuplicates('skill', skills.map((skill) => skill.id), errors)
  reportDuplicates('category', categories.map((category) => category.id), errors)
  reportDuplicates('track', tracks.map((track) => track.id), errors)
  reportDuplicates('section', sections.map((section) => section.id), errors)
  reportDuplicates('project', projects.map((project) => project.id), errors)
  reportDuplicates('interview problem', interviewProblems.map((problem) => problem.id), errors)
  reportDuplicates('quiz set', quizSets.map((quiz) => quiz.id), errors)

  for (const skill of skills) {
    if (!categoryIds.has(skill.category)) {
      errors.push(`Skill "${skill.id}" references missing category "${skill.category}"`)
    }
  }
  reportDuplicates('lesson', sections.flatMap((section) => section.lessons.map((lesson) => lesson.id)), errors)
  const challenges = [
    ...sections.flatMap((section) => section.lessons.flatMap((lesson) => lesson.challenges)),
    ...projects.flatMap((project) => project.milestones.map((milestone) => milestone.challenge)),
    ...interviewProblems.map((problem) => problem.challenge),
  ]
  reportDuplicates('challenge', challenges.map((challenge) => challenge.id), errors)
  reportDuplicates('project milestone', projects.flatMap((project) => project.milestones.map((milestone) => milestone.id)), errors)
  reportDuplicates('question', quizSets.flatMap((quiz) => quiz.questions.map((question) => question.id)), errors)
  validateSkillGraph(skills, errors)

  for (const track of tracks) {
    for (const duplicateSectionId of duplicates(track.sectionIds)) {
      errors.push(`Track "${track.id}" repeats section "${duplicateSectionId}"`)
    }
    for (const sectionId of track.sectionIds) {
      if (!sectionIds.has(sectionId)) {
        errors.push(`Track "${track.id}" references missing section "${sectionId}"`)
      }
    }
  }

  function validateChallenge(challenge: Challenge) {
        for (const skillId of challenge.skills) {
          if (!skillIds.has(skillId)) {
            errors.push(`Challenge "${challenge.id}" references missing skill "${skillId}"`)
          }
        }

        if (challenge.runtime.environment === 'worker' && challenge.runtime.capabilities.dom) {
          errors.push(`Challenge "${challenge.id}" cannot grant DOM access in a worker runtime`)
        }
        if (challenge.runtime.environment === 'dom' && !challenge.runtime.capabilities.dom) {
          errors.push(`Challenge "${challenge.id}" uses the DOM runtime without declaring DOM capability`)
        }
        for (const duplicateSkillId of duplicates(challenge.skills)) {
          errors.push(`Challenge "${challenge.id}" repeats skill "${duplicateSkillId}"`)
        }

        const hintLevels = challenge.hints.map((hint) => hint.level)
        for (let index = 1; index < hintLevels.length; index++) {
          const currentLevel = hintLevels[index]
          const previousLevel = hintLevels[index - 1]
          if (currentLevel !== undefined && previousLevel !== undefined && currentLevel <= previousLevel) {
            errors.push(`Challenge "${challenge.id}" hints must have unique ascending levels`)
            break
          }
        }

        const fixtureNames = [
          ...challenge.authoring.acceptedSolutions,
          ...challenge.authoring.rejectedSolutions,
        ].map((fixture) => fixture.name)
        for (const duplicateName of duplicates(fixtureNames)) {
          errors.push(`Challenge "${challenge.id}" repeats fixture name "${duplicateName}"`)
        }

        const acceptedSources = new Set([
          challenge.authoring.referenceSolution.trim(),
          ...challenge.authoring.acceptedSolutions.map((fixture) => fixture.source.trim()),
        ])
        for (const rejected of challenge.authoring.rejectedSolutions) {
          if (acceptedSources.has(rejected.source.trim())) {
            errors.push(
              `Challenge "${challenge.id}" fixture "${rejected.name}" is both accepted and rejected`,
            )
          }
        }
  }

  for (const challenge of challenges) validateChallenge(challenge)

  for (const project of projects) {
    errors.push(...validateApplicationProject(project))
    if (!categoryIds.has(project.category)) {
      errors.push(`Project "${project.id}" references missing category "${project.category}"`)
    }
    for (const skillId of project.skills) {
      if (!skillIds.has(skillId)) errors.push(`Project "${project.id}" references missing skill "${skillId}"`)
    }
    const milestoneSkills = new Set(project.milestones.flatMap((milestone) => milestone.challenge.skills))
    for (const skillId of milestoneSkills) {
      if (!project.skills.includes(skillId)) errors.push(`Project "${project.id}" milestone uses undeclared project skill "${skillId}"`)
    }
  }

  function validateQuestion(question: Question, quiz: QuizSet) {
    const feedbackKeys = Object.keys(('feedback' in question.answer ? question.answer.feedback : undefined) ?? {})
    const feedbackTargets = feedbackTargetIds(question)
    for (const key of feedbackKeys) {
      if (!feedbackTargets.includes(key)) errors.push(`Question "${question.id}" has feedback for unknown choice "${key}"`)
    }
    for (const skillId of question.skills) {
      if (!skillIds.has(skillId)) errors.push(`Question "${question.id}" references missing skill "${skillId}"`)
    }
    for (const duplicateSkillId of duplicates(question.skills)) {
      errors.push(`Question "${question.id}" repeats skill "${duplicateSkillId}"`)
    }
    if ('options' in question) {
      const optionIds = question.options.map((option) => option.id)
      reportDuplicates(`option in question "${question.id}"`, optionIds, errors)
      for (const answerId of question.answer.correctOptionIds) {
        if (!optionIds.includes(answerId)) errors.push(`Question "${question.id}" answer references missing option "${answerId}"`)
      }
    } else if ('items' in question) {
      const itemIds = question.items.map((item) => item.id)
      reportDuplicates(`item in question "${question.id}"`, itemIds, errors)
      if (question.answer.orderedItemIds.length !== itemIds.length || new Set(question.answer.orderedItemIds).size !== itemIds.length || question.answer.orderedItemIds.some((id) => !itemIds.includes(id))) {
        errors.push(`Question "${question.id}" ordering answer must contain every item exactly once`)
      }
    } else if ('left' in question) {
      const leftIdList = question.left.map((item) => item.id)
      const rightIdList = question.right.map((item) => item.id)
      reportDuplicates(`left item in question "${question.id}"`, leftIdList, errors)
      reportDuplicates(`right item in question "${question.id}"`, rightIdList, errors)
      const leftIds = new Set(leftIdList)
      const rightIds = new Set(rightIdList)
      const answerLeftIds = question.answer.pairs.map((pair) => pair.leftId)
      const answerRightIds = question.answer.pairs.map((pair) => pair.rightId)
      if (
        question.answer.pairs.some((pair) => !leftIds.has(pair.leftId) || !rightIds.has(pair.rightId)) ||
        answerLeftIds.length !== leftIds.size || new Set(answerLeftIds).size !== leftIds.size ||
        answerRightIds.length !== rightIds.size || new Set(answerRightIds).size !== rightIds.size
      ) {
        errors.push(`Question "${question.id}" matching answer must pair every item exactly once`)
      }
    }
    if (quiz.purpose === 'concept-check' && !quiz.evidenceSequenceId) {
      errors.push(`Concept check "${quiz.id}" requires an evidence sequence`)
    }
  }
  for (const quiz of quizSets) {
    if (!categoryIds.has(quiz.category)) {
      errors.push(`Quiz set "${quiz.id}" references missing category "${quiz.category}"`)
    }
    for (const question of quiz.questions) validateQuestion(question, quiz)
  }

  validateKnowledgeLessons(catalog, challenges, errors)

  const transfers = challenges.filter((challenge) => challenge.evidence?.role === 'transfer')
  for (const transfer of transfers) {
    const sequenceId = transfer.evidence?.sequenceId
    const guidedSkills = new Set(challenges
      .filter((challenge) => challenge.evidence?.sequenceId === sequenceId && challenge.evidence?.role === 'guided-practice')
      .flatMap((challenge) => challenge.skills))
    const transferSkills = new Set(transfer.skills)
    for (const skillId of new Set([...guidedSkills, ...transferSkills])) {
      if (!guidedSkills.has(skillId) || !transferSkills.has(skillId)) errors.push(`Transfer challenge "${transfer.id}" and guided sequence "${sequenceId}" must measure the same canonical skills`)
    }
    const conceptCheck = quizSets.find((quiz) => quiz.purpose === 'concept-check' && quiz.evidenceSequenceId === sequenceId)
    if (!conceptCheck) errors.push(`Transfer challenge "${transfer.id}" has no concept check for sequence "${sequenceId}"`)
    else {
      const conceptSkills = new Set(conceptCheck.questions.flatMap((question) => question.skills))
      for (const skillId of new Set([...conceptSkills, ...transferSkills])) {
        if (!conceptSkills.has(skillId) || !transferSkills.has(skillId)) errors.push(`Concept check "${conceptCheck.id}" and transfer challenge "${transfer.id}" must measure the same canonical skills`)
      }
    }
  }

  return errors
}

/** The ids answer-specific feedback is keyed by: options, 'true'/'false', or matching rows. */
export function feedbackTargetIds(question: Question): string[] {
  if ('options' in question) return question.options.map((option) => option.id)
  if (question.type === 'true-false') return ['true', 'false']
  if ('left' in question) return question.left.map((item) => item.id)
  return []
}

/** Scripts, event handlers and outside references have no place in a served illustration. */
export function unsafeSvgReasons(svg: string): string[] {
  const reasons: string[] = []
  if (/<script\b/i.test(svg)) reasons.push('contains a <script> element')
  if (/\son[a-z]+\s*=/i.test(svg)) reasons.push('contains an event handler attribute')
  if (/<foreignObject\b/i.test(svg)) reasons.push('contains <foreignObject>')
  if (/(?:href|src)\s*=\s*["'](?!#)/i.test(svg)) reasons.push('references an outside resource')
  if (/url\(\s*['"]?(?!#)/i.test(svg)) reasons.push('loads a resource through url()')
  return reasons
}

function validateKnowledgeAssets(assets: KnowledgeAsset[], errors: string[], assetRoot: string | undefined) {
  reportDuplicates('knowledge asset', assets.map((asset) => asset.id), errors)
  reportDuplicates('knowledge asset file', assets.map((asset) => asset.file), errors)
  for (const asset of assets) {
    const where = `Knowledge asset "${asset.id}"`
    if (asset.provenance.method === 'generated' && !asset.provenance.tool) errors.push(`${where} is generated but does not name the tool`)
    if (asset.review.status === 'approved' && (!asset.review.reviewer || !asset.review.reviewedOn)) errors.push(`${where} is approved without a reviewer and date`)
    if (!assetRoot) continue
    const path = join(assetRoot, asset.file)
    if (!existsSync(path)) { errors.push(`${where} points at missing file "${asset.file}"`); continue }
    if (asset.file.endsWith('.svg')) {
      for (const reason of unsafeSvgReasons(readFileSync(path, 'utf8'))) errors.push(`${where}: ${asset.file} ${reason}`)
    }
  }
}

function validateBlocks(lesson: KnowledgeLesson, assets: Map<string, KnowledgeAsset>, errors: string[]) {
  const where = `Knowledge lesson "${lesson.id}"`
  for (const section of lesson.sections) {
    for (const block of section.blocks) {
      const at = `${where} section "${section.id}"`
      if (block.kind === 'table') {
        for (const row of block.rows) if (row.length !== block.columns.length) errors.push(`${at} has a table row with ${row.length} cells for ${block.columns.length} columns`)
      }
      if (block.kind === 'sequence') {
        const participants = new Set(block.participants.map((participant) => participant.id))
        for (const step of block.steps) {
          if (!participants.has(step.from) || !participants.has(step.to)) errors.push(`${at} has a sequence step between unknown participants "${step.from}" → "${step.to}"`)
          if (step.from === step.to) errors.push(`${at} has a sequence step from "${step.from}" to itself`)
        }
      }
      if (block.kind === 'image') {
        const asset = assets.get(block.asset)
        if (!asset) errors.push(`${at} shows missing asset "${block.asset}"`)
      }
    }
  }
}

function validateKnowledgeLessons(catalog: ContentCatalog, challenges: Challenge[], errors: string[]) {
  const lessons = catalog.knowledgeLessons ?? []
  const library = catalog.knowledgeLibrary ?? { subjects: [] }
  const assets = catalog.knowledgeAssets ?? []
  const lessonIds = new Set(lessons.map((lesson) => lesson.id))
  const categoryIds = new Set(catalog.categories.map((category) => category.id))
  const skillIds = new Set(catalog.skills.map((skill) => skill.id))
  const challengeIds = new Set(challenges.map((challenge) => challenge.id))
  const projectIds = new Set(catalog.projects.map((project) => project.id))
  const interviewSubjects = catalog.interviewSubjectIds ? new Set(catalog.interviewSubjectIds) : undefined
  const assetsById = new Map(assets.map((asset) => [asset.id, asset]))
  const questions = new Map(catalog.quizSets.flatMap((quiz) => quiz.questions.map((question) => [question.id, question] as const)))

  validateKnowledgeAssets(assets, errors, catalog.knowledgeAssets ? join(CONTENT_ROOT, 'knowledge/assets') : undefined)

  // Library: every subject is a curriculum category; every lesson has exactly one place.
  reportDuplicates('knowledge subject', library.subjects.map((subject) => subject.id), errors)
  const topics = library.subjects.flatMap((subject) => subject.topics)
  reportDuplicates('knowledge topic', topics.map((topic) => topic.id), errors)
  const placed = topics.flatMap((topic) => topic.lessons)
  reportDuplicates('lesson placed in more than one topic (lesson id)', placed, errors)
  for (const subject of library.subjects) {
    if (!categoryIds.has(subject.id)) errors.push(`Knowledge subject "${subject.id}" is not a curriculum category`)
    for (const topic of subject.topics) {
      for (const lessonId of topic.lessons) if (!lessonIds.has(lessonId)) errors.push(`Knowledge topic "${topic.id}" lists missing lesson "${lessonId}"`)
    }
  }
  for (const lesson of lessons) if (!placed.includes(lesson.id)) errors.push(`Knowledge lesson "${lesson.id}" is not placed in any topic (content/knowledge/subjects.yaml)`)

  reportDuplicates('knowledge lesson', lessons.map((lesson) => lesson.id), errors)
  for (const quizId of catalog.quizSets.map((quiz) => quiz.id)) {
    if (lessonIds.has(quizId)) errors.push(`Knowledge lesson "${quizId}" reuses a quiz set id; catalog progress keys must be unique`)
  }
  reportDuplicates('question taught by more than one lesson (question id)', lessons.flatMap(lessonQuestionIds), errors)

  for (const lesson of lessons) {
    const where = `Knowledge lesson "${lesson.id}"`
    for (const skillId of lesson.skills) if (!skillIds.has(skillId)) errors.push(`${where} references missing skill "${skillId}"`)
    reportDuplicates(`section in ${where}`, lesson.sections.map((section) => section.id), errors)
    const asked = lessonQuestionIds(lesson)
    reportDuplicates(`question in ${where}`, asked, errors)
    if (!asked.length) errors.push(`${where} asks no questions; add reinforcement questions drawn from its reading`)
    for (const questionId of asked) {
      const question = questions.get(questionId)
      if (!question) { errors.push(`${where} references missing question "${questionId}"`); continue }
      // A lesson teaches with every answer: each choice explains itself when picked.
      const feedback = ('feedback' in question.answer ? question.answer.feedback : undefined) ?? {}
      const unexplained = feedbackTargetIds(question).filter((key) => !feedback[key])
      if (unexplained.length) errors.push(`${where} teaches with question "${questionId}", which has no feedback for ${unexplained.map((key) => `"${key}"`).join(', ')}`)
      for (const skillId of question.skills) {
        if (!lesson.skills.includes(skillId)) errors.push(`${where} teaches question "${questionId}" whose skill "${skillId}" is not among the lesson's skills`)
      }
    }
    for (const prerequisite of lesson.prerequisites) {
      if (prerequisite === lesson.id || !lessonIds.has(prerequisite)) errors.push(`${where} recommends missing or self prerequisite "${prerequisite}"`)
    }
    for (const other of lesson.related.knowledge) {
      if (other === lesson.id || !lessonIds.has(other)) errors.push(`${where} links missing or self lesson "${other}"`)
    }
    for (const challengeId of lesson.related.learn) if (!challengeIds.has(challengeId)) errors.push(`${where} links missing Learn challenge "${challengeId}"`)
    for (const projectId of lesson.related.projects) if (!projectIds.has(projectId)) errors.push(`${where} links missing project "${projectId}"`)
    if (interviewSubjects) {
      for (const subjectId of lesson.related.interview) if (!interviewSubjects.has(subjectId)) errors.push(`${where} links missing Interview subject "${subjectId}"`)
    }
    if (lesson.hero) {
      const hero = assetsById.get(lesson.hero)
      if (!hero) errors.push(`${where} uses missing hero asset "${lesson.hero}"`)
    }
    const blocks = lesson.sections.flatMap((section) => section.blocks)
    if (!blocks.some((block) => block.kind === 'prose')) errors.push(`${where} has no explanatory prose`)
    validateBlocks(lesson, assetsById, errors)
    validateModuleSize(lesson, errors)
  }
}

/**
 * A Knowledge lesson is a focused module (docs/33): one concept, read in a few
 * minutes, teaching what its questions reinforce. These limits keep it that
 * way; split a larger subject into several modules instead.
 */
export const MODULE_LIMITS = { sections: 2, paragraphs: 3, callouts: 1, visuals: 2, examples: 1, exampleLines: 16 } as const
const VISUAL_BLOCKS = new Set(['comparison', 'anatomy', 'annotated-code', 'bands', 'table', 'sequence', 'chart', 'image'])

function validateModuleSize(lesson: KnowledgeLesson, errors: string[]) {
  const where = `Knowledge lesson "${lesson.id}"`
  const blocks = lesson.sections.flatMap((section) => section.blocks)
  const paragraphs = blocks.flatMap((block) => block.kind === 'prose' ? block.text.split(/\n\s*\n/).filter((part) => part.trim()) : []).length
  const count = (kind: string) => blocks.filter((block) => block.kind === kind).length
  const visuals = blocks.filter((block) => VISUAL_BLOCKS.has(block.kind)).length + (lesson.hero ? 1 : 0)
  const L = MODULE_LIMITS
  if (lesson.sections.length > L.sections) errors.push(`${where} has ${lesson.sections.length} sections; a module has at most ${L.sections}. Split it into separate lessons`)
  if (paragraphs > L.paragraphs) errors.push(`${where} has ${paragraphs} paragraphs; a module explains its concept in at most ${L.paragraphs}`)
  if (count('callout') > L.callouts) errors.push(`${where} has ${count('callout')} callouts; at most ${L.callouts}`)
  if (visuals > L.visuals) errors.push(`${where} has ${visuals} visuals (figures, images or a hero); at most ${L.visuals}`)
  if (count('example') > L.examples) errors.push(`${where} has ${count('example')} worked examples; at most ${L.examples}`)
  for (const block of blocks) {
    if (block.kind !== 'example') continue
    const lines = block.code.source.split('\n').length
    if (lines > L.exampleLines) errors.push(`${where} example "${block.title}" is ${lines} lines; keep examples to ${L.exampleLines} or fewer`)
  }
  if (lesson.misconceptions.length) errors.push(`${where} lists misconceptions separately; put a common mistake in the prose or in a question's feedback`)
  if (lesson.takeaways.length) errors.push(`${where} has takeaways; a module does not repeat itself in a summary`)
}

export function loadAndValidateCatalog(): { catalog: ContentCatalog; errors: string[] } {
  const catalog = {
    skills: loadSkills(),
    categories: loadCategories(),
    tracks: loadAllTracks(),
    sections: loadAllSections(),
    projects: loadAllProjects(),
    interviewProblems: loadAllInterviewProblems(),
    quizSets: loadAllQuizSets(),
    knowledgeLessons: loadAllKnowledgeLessons(),
    knowledgeLibrary: loadKnowledgeLibrary(),
    knowledgeAssets: loadKnowledgeAssets(),
    interviewSubjectIds: getInterviewContent().taxonomy.subjects.map((subject) => subject.id),
  }
  return { catalog, errors: validateCatalog(catalog) }
}

function main() {
  const { catalog, errors } = loadAndValidateCatalog()
  for (const error of errors) console.error(`✗ ${error}`)
  if (errors.length > 0) {
    console.error(`\n${errors.length} content error(s) found.`)
    process.exitCode = 1
    return
  }

  const challengeCount = catalog.sections.reduce(
    (count, section) =>
      count + section.lessons.reduce((lessonCount, lesson) => lessonCount + lesson.challenges.length, 0),
    0,
  )
  console.log(
    `✓ Content valid — ${catalog.skills.length} skills, ${catalog.tracks.length} track(s), ${challengeCount} Learn challenge(s), ${catalog.projects.length} project(s), ${catalog.interviewProblems.length} interview problem(s), ${catalog.quizSets.length} quiz set(s), ${catalog.knowledgeLessons?.length ?? 0} knowledge lesson(s), ${catalog.knowledgeAssets?.length ?? 0} knowledge asset(s)`,
  )
}

if (require.main === module) main()
