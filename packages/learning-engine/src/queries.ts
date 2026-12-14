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
  KnowledgeTopic,
} from '@code-trainer/content-schema'
import {
  loadSkills,
  loadAllTracks,
  loadAllSections,
  loadAllProjects,
  loadAllInterviewProblems,
  loadAllQuizSets,
  loadAllKnowledgeTopics,
} from './loader'
import type { ContentRepository } from './repository'
import { YamlContentRepository } from './yaml-repository'

export type ContentMode = 'learn' | 'projects' | 'interview' | 'knowledge'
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
  progression?: 'intro' | 'standard' | 'transfer' | 'advanced'
  skills?: string[]
  mode?: 'practice' | 'checkpoint' | 'interview-review'
  purpose?: 'knowledge' | 'concept-check'
  /** Projects V2 application catalog fields */
  /** Projects: application or legacy. Knowledge: topic (a taught page) or omitted for a practice set. */
  kind?: 'application' | 'legacy' | 'topic'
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
  knowledgeTopics: KnowledgeTopic[]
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
      knowledgeTopics: loadAllKnowledgeTopics(),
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

/** Learner-safe project projection for the Projects V2 workspace: no solutions or fixtures. */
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
    kind: application ? 'application' as const : 'legacy' as const,
    application: application
      ? {
          difficulty: application.difficulty,
          technologies: application.technologies,
          buildSummary: application.buildSummary,
          outcomes: application.outcomes,
          files: application.files ?? [],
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

function toPublicQuestion(question: Question): PublicQuestion {
  const { answer: _answer, ...publicQuestion } = question
  return publicQuestion
}

export function getQuizSetPublic(id: string): PublicQuizSet | undefined {
  const quiz = getQuizSet(id)
  if (!quiz) return undefined
  return { ...quiz, questions: quiz.questions.map(toPublicQuestion) }
}

export function listKnowledgeTopics(): KnowledgeTopic[] {
  return getCache().knowledgeTopics
}

export function getKnowledgeTopic(id: string): KnowledgeTopic | undefined {
  return getCache().knowledgeTopics.find((topic) => topic.id === id)
}

/** The topic that teaches a question, if any. */
export function getKnowledgeTopicForQuestion(questionId: string): KnowledgeTopic | undefined {
  return getCache().knowledgeTopics.find((topic) => topic.questions.includes(questionId))
}

/** Quiz sets whose every question is taught by some topic; the catalog lists the topic instead. */
function quizSetIdsFoldedIntoTopics(): Set<string> {
  const taught = new Set(getCache().knowledgeTopics.flatMap((topic) => topic.questions))
  return new Set(getCache().quizSets
    .filter((quiz) => quiz.purpose === 'knowledge' && quiz.questions.every((question) => taught.has(question.id)))
    .map((quiz) => quiz.id))
}

export interface PublicKnowledgeLink { id: string; title: string; path: string }
export type PublicKnowledgeTopic = Omit<KnowledgeTopic, 'questions' | 'related' | 'prerequisites'> & {
  questions: PublicQuestion[]
  prerequisites: PublicKnowledgeLink[]
  related: { learn: PublicKnowledgeLink[]; projects: PublicKnowledgeLink[] }
  /** Recommended next topic in the same category. */
  next?: PublicKnowledgeLink
}

function learnLink(challengeId: string): PublicKnowledgeLink | undefined {
  for (const track of getCache().tracks) {
    for (const section of getCache().sections.filter((candidate) => track.sectionIds.includes(candidate.id))) {
      for (const lesson of section.lessons) {
        const challenge = lesson.challenges.find((candidate) => candidate.id === challengeId)
        if (challenge) return { id: challenge.id, title: challenge.title, path: `/learn/${track.id}/${section.id}/${challenge.id}` }
      }
    }
  }
  return undefined
}

function topicLink(topic: KnowledgeTopic): PublicKnowledgeLink {
  return { id: topic.id, title: topic.title, path: `/knowledge/topics/${topic.id}` }
}

/** Learner-safe topic: questions without answers, related items resolved to titles and paths. */
export function getKnowledgeTopicPublic(id: string): PublicKnowledgeTopic | undefined {
  const topic = getKnowledgeTopic(id)
  if (!topic) return undefined
  const questions = topic.questions.flatMap((questionId) => {
    const found = getQuestionPrivate(questionId)
    return found ? [toPublicQuestion(found.question)] : []
  })
  const siblings = getCache().knowledgeTopics.filter((candidate) => candidate.category === topic.category)
  const next = siblings[siblings.indexOf(topic) + 1]
  return {
    ...topic,
    questions,
    prerequisites: topic.prerequisites.flatMap((prerequisiteId) => {
      const prerequisite = getKnowledgeTopic(prerequisiteId)
      return prerequisite ? [topicLink(prerequisite)] : []
    }),
    related: {
      learn: topic.related.learn.flatMap((challengeId) => learnLink(challengeId) ?? []),
      projects: topic.related.projects.flatMap((projectId) => {
        const project = getProject(projectId)
        return project ? [{ id: project.id, title: project.title, path: `/projects/v2/${project.id}` }] : []
      }),
    },
    ...(next ? { next: topicLink(next) } : {}),
  }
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
  const folded = quizSetIdsFoldedIntoTopics()
  return {
    mode,
    title: 'Knowledge',
    description: 'Study core software concepts, then reinforce them with practice.',
    items: [
      ...getCache().knowledgeTopics.map((topic) => ({
        id: topic.id,
        title: topic.title,
        summary: topic.summary,
        kind: 'topic' as const,
        skills: topic.skills,
        topic: topic.category,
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
