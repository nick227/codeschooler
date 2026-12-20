import type {
  Skill,
  Track,
  Section,
  Lesson,
  Challenge,
  Project,
  InterviewProblem,
  QuizSet,
  Question,
  KnowledgeLesson,
  KnowledgeLibrary,
  KnowledgeAsset,
} from '@code-trainer/content-schema'
import { lessonQuestionIds } from '@code-trainer/content-schema'
import {
  loadSkills,
  loadAllTracks,
  loadAllSections,
  loadAllProjects,
  loadAllInterviewProblems,
  loadAllQuizSets,
  loadAllKnowledgeLessons,
  loadKnowledgeLibrary,
  loadKnowledgeAssets,
} from './loader'
import type { ContentRepository } from './repository'
import { cumulativeSolutionFiles } from './projectApplications'
import { YamlContentRepository } from './yaml-repository'

/** Runtime list of content modes; `architecture/platform.yaml` `modes` must match (pnpm architecture:check). */
export const CONTENT_MODES = ['learn', 'projects', 'interview', 'knowledge'] as const
export type ContentMode = (typeof CONTENT_MODES)[number]
export interface PublicModeItem {
  id: string
  title: string
  summary: string
  challengeId?: string
  /** Left-rail topic id — section for learn, pattern for interview, authored category for projects/knowledge. */
  topic?: string
  // Filter metadata — present only on modes that carry these fields
  difficulty?: 'beginner' | 'easy' | 'medium' | 'hard'
  pattern?: string
  /** Interview subsection (LeetCode patterns vs explanation/design). */
  track?: 'leetcode-patterns' | 'explanation' | 'system-design'
  /** Projects track (frontend, css-design, backend, fullstack, data-design, web-security). */
  projectTrack?: 'frontend' | 'css-design' | 'backend' | 'fullstack' | 'data-design' | 'web-security'
  progression?: 'intro' | 'standard' | 'transfer' | 'advanced'
  skills?: string[]
  mode?: 'practice' | 'checkpoint' | 'interview-review'
  purpose?: 'knowledge' | 'concept-check'
  /** Projects V2 application catalog fields */
  /** Projects: application or legacy. Knowledge: lesson (a taught page) or omitted for a practice set. */
  kind?: 'application' | 'legacy' | 'lesson'
  /** Knowledge lessons: estimated minutes to read. */
  readingMinutes?: number
  /** Knowledge lessons: how much the reader is assumed to know. */
  level?: 'beginner' | 'intermediate' | 'advanced'
  /** Knowledge lessons: the library topic that groups them inside a subject. */
  lessonTopic?: { id: string; title: string }
  /** Knowledge lessons: section titles, so a catalog can name where a reader stopped. */
  sections?: Array<{ id: string; title: string }>
  technologies?: string[]
  milestoneCount?: number
  milestoneChallengeIds?: string[]
  buildSummary?: string
  virtualApi?: boolean
}
export interface PublicModeCatalog {
  mode: ContentMode
  title: string
  description: string
  items: PublicModeItem[]
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, Extract<keyof T, K>> : never
export type PublicQuestion = DistributiveOmit<Question, 'answer'>
export type PublicQuizSet = Omit<QuizSet, 'questions'> & { questions: PublicQuestion[] }

let repositoryInstance: ContentRepository = new YamlContentRepository()

export function setContentRepository(repo: ContentRepository) {
  repositoryInstance = repo
}

export function getContentRepository(): ContentRepository {
  return repositoryInstance
}

let cache: {
  skills: Skill[]
  tracks: Track[]
  sections: Section[]
  projects: Project[]
  interviewProblems: InterviewProblem[]
  quizSets: QuizSet[]
  knowledgeLessons: KnowledgeLesson[]
  knowledgeLibrary: KnowledgeLibrary
  knowledgeAssets: KnowledgeAsset[]
} | null = null

function getCache() {
  if (!cache) {
    cache = {
      skills: loadSkills(),
      tracks: loadAllTracks(),
      sections: loadAllSections(),
      projects: loadAllProjects(),
      interviewProblems: loadAllInterviewProblems(),
      quizSets: loadAllQuizSets(),
      knowledgeLessons: loadAllKnowledgeLessons(),
      knowledgeLibrary: loadKnowledgeLibrary(),
      knowledgeAssets: loadKnowledgeAssets(),
    }
  }
  return cache
}

export function resetContentCache() {
  cache = null
}

export function listSkills(): Skill[] {
  return getCache().skills
}

export function getSkill(id: string): Skill | undefined {
  return getCache().skills.find((s) => s.id === id)
}

export function listTracks(): Track[] {
  return getCache().tracks
}

export function getTrack(id: string): Track | undefined {
  return getCache().tracks.find((t) => t.id === id)
}

export function listSections(): Section[] {
  return getCache().sections
}

export function listSectionsForTrack(trackId: string): Section[] {
  const track = getTrack(trackId)
  if (!track) return []
  return getCache().sections.filter((s) => track.sectionIds.includes(s.id))
}

export function getSection(id: string): Section | undefined {
  return getCache().sections.find((s) => s.id === id)
}

export function listLessonsForSection(sectionId: string): Lesson[] {
  return getSection(sectionId)?.lessons ?? []
}

export function getLesson(id: string): Lesson | undefined {
  for (const section of getCache().sections) {
    const lesson = section.lessons.find((l) => l.id === id)
    if (lesson) return lesson
  }
  return undefined
}

export function getChallenge(id: string): Challenge | undefined {
  for (const section of getCache().sections) {
    for (const lesson of section.lessons) {
      const challenge = lesson.challenges.find((c) => c.id === id)
      if (challenge) return challenge
    }
  }
  for (const project of getCache().projects) {
    const challenge = project.milestones.find((milestone) => milestone.challenge.id === id)?.challenge
    if (challenge) return challenge
  }
  const interviewChallenge = getCache().interviewProblems.find((problem) => problem.challenge.id === id)?.challenge
  if (interviewChallenge) return interviewChallenge
  return undefined
}

export function listProjects(): Project[] {
  return getCache().projects
}

export function getProject(id: string): Project | undefined {
  return getCache().projects.find((project) => project.id === id)
}

/** Learner-facing project projection; guided hints exclude level-four answers and private fixtures. */
export function getProjectPublic(id: string) {
  const project = getProject(id)
  if (!project) return undefined
  const application = project.application
  return {
    id: project.id,
    revision: project.revision,
    title: project.title,
    description: project.description,
    category: project.category,
    skills: project.skills,
    references: project.references ?? [],
    solutionGuide: project.solutionGuide ?? [],
    solutionFileGuides: project.solutionFileGuides ?? [],
    kind: application ? 'application' as const : 'legacy' as const,
    application: application
      ? {
          track: application.track,
          difficulty: application.difficulty,
          technologies: application.technologies,
          buildSummary: application.buildSummary,
          outcomes: application.outcomes,
          files: application.files ?? [],
          previewFiles: project.milestones.length > 0
            ? cumulativeSolutionFiles(project, project.milestones.length - 1).filter((file) => !file.path.startsWith('/__checks__/'))
            : (application.files ?? []),
          checkFiles: application.checkFiles ?? [],
          entry: application.entry,
          runtime: application.runtime,
          defaultOpen: application.defaultOpen ?? project.milestones[0]?.focusPaths ?? [application.entry.js],
        }
      : undefined,
    milestones: project.milestones.map((milestone) => ({
      id: milestone.id,
      revision: milestone.revision,
      title: milestone.title,
      summary: milestone.summary,
      focusPaths: milestone.focusPaths ?? [],
      requirements: milestone.requirements ?? [],
      evaluate: milestone.evaluate ?? application?.entry.js ?? '/js/main.js',
      challengeId: milestone.challenge.id,
      hints: milestone.challenge.hints.filter((hint) => hint.level < 4),
    })),
  }
}

/** Locate the application project + milestone that owns a challenge id. */
export function getProjectMilestoneByChallenge(challengeId: string) {
  for (const project of getCache().projects) {
    const index = project.milestones.findIndex((milestone) => milestone.challenge.id === challengeId)
    if (index !== -1) return { project, milestone: project.milestones[index]!, index }
  }
  return undefined
}

export function listInterviewProblems(): InterviewProblem[] {
  return getCache().interviewProblems
}

export function getInterviewProblem(id: string): InterviewProblem | undefined {
  return getCache().interviewProblems.find((problem) => problem.id === id)
}

export function listQuizSets(): QuizSet[] {
  return getCache().quizSets
}

export function getQuizSet(id: string): QuizSet | undefined {
  return getCache().quizSets.find((quiz) => quiz.id === id)
}

export function getQuestionPrivate(id: string): { quizSet: QuizSet; question: Question } | undefined {
  for (const quizSet of getCache().quizSets) {
    const question = quizSet.questions.find((candidate) => candidate.id === id)
    if (question) return { quizSet, question }
  }
  return undefined
}

export function toPublicQuestion(question: Question): PublicQuestion {
  const { answer: _answer, ...publicQuestion } = question
  return publicQuestion
}

export function getQuizSetPublic(id: string): PublicQuizSet | undefined {
  const quiz = getQuizSet(id)
  if (!quiz) return undefined
  return { ...quiz, questions: quiz.questions.map(toPublicQuestion) }
}

/** Lessons, the library structure and visual assets (docs/33). Built into public views by ./knowledge. */
export function knowledgeContent() {
  const { knowledgeLessons, knowledgeLibrary, knowledgeAssets } = getCache()
  return { lessons: knowledgeLessons, library: knowledgeLibrary, assets: knowledgeAssets }
}

/** Lessons a learner can open: everything except drafts. */
export function listKnowledgeLessons(): KnowledgeLesson[] {
  return getCache().knowledgeLessons.filter((lesson) => lesson.status !== 'draft')
}

export function getKnowledgeLesson(id: string): KnowledgeLesson | undefined {
  return listKnowledgeLessons().find((lesson) => lesson.id === id)
}

/**
 * Quiz sets whose every question is taught by some lesson; the catalog lists the lesson instead.
 * Learn checkpoint sets fold too: answers given in a lesson are recorded as the same per-question
 * evidence, and the set stays loadable by id.
 */
function quizSetIdsFoldedIntoLessons(): Set<string> {
  const taught = new Set(listKnowledgeLessons().flatMap(lessonQuestionIds))
  return new Set(getCache().quizSets
    .filter((quiz) => quiz.questions.every((question) => taught.has(question.id)))
    .map((quiz) => quiz.id))
}

/** Lessons in library order: subject, then topic, then the topic's lesson order. */
function lessonsInLibraryOrder(): Array<{ lesson: KnowledgeLesson; subjectId: string; topic: { id: string; title: string } }> {
  const lessons = new Map(listKnowledgeLessons().map((lesson) => [lesson.id, lesson]))
  return getCache().knowledgeLibrary.subjects.flatMap((subject) => subject.topics.flatMap((topic) =>
    topic.lessons.flatMap((lessonId) => {
      const lesson = lessons.get(lessonId)
      return lesson ? [{ lesson, subjectId: subject.id, topic: { id: topic.id, title: topic.title } }] : []
    })))
}

/** Words a reader reads, at about 200 a minute, plus half a minute for each example or visual. */
export function readingMinutes(lesson: KnowledgeLesson): number {
  const words = (value: string) => value.split(/\s+/).filter(Boolean).length
  let count = words(lesson.summary)
  let pauses = 0
  for (const block of lesson.sections.flatMap((section) => section.blocks)) {
    switch (block.kind) {
      case 'prose': case 'heading': count += words(block.text); break
      case 'callout': count += words(block.title) + words(block.text); break
      case 'terms': count += block.items.reduce((sum, item) => sum + words(item.term) + words(item.definition), 0); break
      case 'comparison': count += block.items.reduce((sum, item) => sum + words(item.summary) + item.points.reduce((s2, point) => s2 + words(point), 0), 0); pauses += 1; break
      case 'example': count += words(block.walkthrough); pauses += 1; break
      case 'check': break
      default: pauses += 1
    }
  }
  for (const misconception of lesson.misconceptions) count += words(misconception.belief) + words(misconception.reality) + words(misconception.fix)
  for (const takeaway of lesson.takeaways) count += words(takeaway)
  return Math.max(1, Math.ceil(count / 200 + pauses / 2))
}

export function listModeItems(mode: ContentMode): PublicModeCatalog {
  if (mode === 'learn') {
    return {
      mode,
      title: 'Learn',
      description: 'Structured step-by-step coding lessons from beginner to advanced.',
      items: getCache().sections.flatMap((section) => section.lessons.flatMap((lesson) =>
        lesson.challenges.map((challenge) => ({ id: challenge.id, title: challenge.title, summary: lesson.summary, challengeId: challenge.id })))),
    }
  }
  if (mode === 'projects') {
    return {
      mode,
      title: 'Projects',
      description: 'Build working applications with multiple files and live previews.',
      items: getCache().projects.map((project) => ({
        id: project.id,
        title: project.title,
        summary: project.application?.buildSummary ?? project.description,
        challengeId: project.milestones[0]?.challenge.id,
        skills: project.skills,
        topic: project.category,
        kind: project.application ? 'application' as const : 'legacy' as const,
        projectTrack: project.application?.track ?? 'frontend',
        difficulty: project.application?.difficulty,
        technologies: project.application?.technologies,
        milestoneCount: project.milestones.length,
        milestoneChallengeIds: project.milestones.map((milestone) => milestone.challenge.id),
        buildSummary: project.application?.buildSummary ?? project.description,
        virtualApi: project.application?.runtime.virtualApi ?? false,
      })),
    }
  }
  if (mode === 'interview') {
    return {
      mode,
      title: 'Interview',
      description:
        'Coding drills moved to Learn → LeetCode Challenges. Mock interview sessions are coming next.',
      items: getCache().interviewProblems.map((problem) => ({
        id: problem.id,
        title: problem.title,
        summary: problem.summary,
        challengeId: problem.challenge.id,
        difficulty: problem.difficulty,
        pattern: problem.pattern,
        track: problem.track ?? 'leetcode-patterns',
        progression: problem.progression,
        skills: problem.challenge.skills,
        topic: problem.pattern,
      })),
    }
  }
  const folded = quizSetIdsFoldedIntoLessons()
  return {
    mode,
    title: 'Knowledge',
    description: 'Study core software concepts, then reinforce them with practice.',
    items: [
      ...lessonsInLibraryOrder().map(({ lesson, subjectId, topic }) => ({
        id: lesson.id,
        title: lesson.title,
        summary: lesson.summary,
        kind: 'lesson' as const,
        skills: lesson.skills,
        technologies: lesson.technologies,
        readingMinutes: readingMinutes(lesson),
        level: lesson.difficulty,
        lessonTopic: topic,
        sections: lesson.sections.map((section) => ({ id: section.id, title: section.title })),
        topic: subjectId,
      })),
      ...getCache().quizSets.filter((quiz) => !folded.has(quiz.id)).map((quiz) => {
      const skills = [...new Set(quiz.questions.flatMap((question) => question.skills))]
      return {
        id: quiz.id,
        title: quiz.title,
        summary: quiz.description,
        mode: quiz.mode,
        purpose: quiz.purpose,
        skills,
        topic: quiz.category,
      }
    }),
    ],
  }
}

export function getChallengeContext(
  challengeId: string,
): { section: Section; lesson: Lesson; challenge: Challenge } | undefined {
  for (const section of getCache().sections) {
    for (const lesson of section.lessons) {
      const challenge = lesson.challenges.find((c) => c.id === challengeId)
      if (challenge) return { section, lesson, challenge }
    }
  }
  return undefined
}
