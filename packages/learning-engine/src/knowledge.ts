import { lessonQuestionIds, type KnowledgeAsset, type KnowledgeBlock, type KnowledgeLesson } from '@code-trainer/content-schema'
import {
  getKnowledgeLesson, getProject, getQuestionPrivate, knowledgeContent, listKnowledgeLessons, listSectionsForTrack,
  listTracks, readingMinutes, toPublicQuestion, type PublicQuestion,
} from './queries'
import { getInterviewContent } from './interview/content'

/**
 * Learner-safe Knowledge lessons (docs/33). Questions lose their answers;
 * images become served assets with their alt text and credit; related ids
 * become titled links; the library supplies subject, topic and neighbours.
 */

export interface PublicKnowledgeLink { id: string; title: string; path: string }

export interface PublicKnowledgeAsset {
  id: string
  /** Server path of the file; prefix with the API origin. */
  src: string
  kind: KnowledgeAsset['kind']
  width: number
  height: number
  alt: string
  caption: string
  /** Who made it and how, in one line: shown under the image. */
  credit: string
}

type ImageBlock = Extract<KnowledgeBlock, { kind: 'image' }>
export type PublicKnowledgeBlock =
  | Exclude<KnowledgeBlock, ImageBlock>
  | { kind: 'image'; asset: PublicKnowledgeAsset }

export interface PublicKnowledgeLesson {
  id: string
  revision: number
  title: string
  summary: string
  objectives: string[]
  difficulty: KnowledgeLesson['difficulty']
  technologies: string[]
  skills: string[]
  readingMinutes: number
  subject: { id: string; title: string }
  topic: { id: string; title: string; lessons: PublicKnowledgeLink[] }
  hero?: PublicKnowledgeAsset
  sections: Array<{ id: string; title: string; blocks: PublicKnowledgeBlock[] }>
  misconceptions: KnowledgeLesson['misconceptions']
  takeaways: string[]
  /** Reinforcement question ids after the reading. */
  reinforcement: string[]
  /** Every question the lesson asks, embedded and reinforcement, without answers. */
  questions: PublicQuestion[]
  prerequisites: PublicKnowledgeLink[]
  related: { learn: PublicKnowledgeLink[]; projects: PublicKnowledgeLink[]; interview: PublicKnowledgeLink[]; knowledge: PublicKnowledgeLink[] }
  previous?: PublicKnowledgeLink
  next?: PublicKnowledgeLink
}

export function knowledgeLessonPath(id: string): string {
  return `/knowledge/lessons/${id}`
}

function lessonLink(lesson: KnowledgeLesson): PublicKnowledgeLink {
  return { id: lesson.id, title: lesson.title, path: knowledgeLessonPath(lesson.id) }
}

const KIND_NAMES: Record<KnowledgeAsset['kind'], string> = { illustration: 'Illustration', diagram: 'Diagram', chart: 'Chart', photo: 'Photograph' }

/** One line for under the image: who made it, and how. */
function credit(asset: KnowledgeAsset): string {
  const { provenance } = asset
  const kind = KIND_NAMES[asset.kind]
  const how = provenance.method === 'generated' ? `${kind} by ${provenance.author}, generated with ${provenance.tool ?? 'a generative tool'}`
    : provenance.method === 'licensed' ? `${kind} licensed from ${provenance.author}`
    : `${kind} by ${provenance.author}`
  return asset.attribution ? `${how}. ${asset.attribution}` : how
}

export function toPublicAsset(asset: KnowledgeAsset, caption = asset.caption): PublicKnowledgeAsset {
  return {
    id: asset.id, src: `/knowledge-assets/${asset.file}`, kind: asset.kind, width: asset.width, height: asset.height,
    alt: asset.alt, caption, credit: credit(asset),
  }
}

function learnLink(challengeId: string): PublicKnowledgeLink | undefined {
  for (const track of listTracks()) {
    for (const section of listSectionsForTrack(track.id)) {
      for (const lesson of section.lessons) {
        const challenge = lesson.challenges.find((candidate) => candidate.id === challengeId)
        if (challenge) return { id: challenge.id, title: challenge.title, path: `/learn/${track.id}/${section.id}/${challenge.id}` }
      }
    }
  }
  return undefined
}

/** Interview collections that ask about a subject, so a reader can practise it out loud. */
function interviewLinks(subjectIds: string[]): PublicKnowledgeLink[] {
  if (!subjectIds.length) return []
  const content = getInterviewContent()
  return content.blueprints
    .filter((blueprint) => blueprint.sections.some((section) => section.select.subjects?.some((subject) => subjectIds.includes(subject))))
    .map((blueprint) => ({ id: blueprint.id, title: blueprint.title, path: `/interview/setup/${blueprint.id}` }))
}

/** Where a lesson sits in the library: subject, topic, and the lessons before and after it. */
export function knowledgeLessonPlace(lessonId: string) {
  const { library } = knowledgeContent()
  const visible = new Map(listKnowledgeLessons().map((lesson) => [lesson.id, lesson]))
  const order = library.subjects.flatMap((subject) => subject.topics.flatMap((topic) =>
    topic.lessons.filter((id) => visible.has(id)).map((id) => ({ id, subject, topic }))))
  const index = order.findIndex((entry) => entry.id === lessonId)
  if (index < 0) return undefined
  const { subject, topic } = order[index]!
  const neighbour = (offset: number) => {
    const entry = order[index + offset]
    return entry && entry.subject.id === subject.id ? lessonLink(visible.get(entry.id)!) : undefined
  }
  return {
    subject: { id: subject.id, title: subject.title },
    topic: { id: topic.id, title: topic.title, lessons: topic.lessons.flatMap((id: string) => visible.has(id) ? [lessonLink(visible.get(id)!)] : []) },
    previous: neighbour(-1),
    next: neighbour(1),
  }
}

export function getKnowledgeLessonPublic(id: string): PublicKnowledgeLesson | undefined {
  const lesson = getKnowledgeLesson(id)
  const place = lesson && knowledgeLessonPlace(lesson.id)
  if (!lesson || !place) return undefined
  const assets = new Map(knowledgeContent().assets.map((asset) => [asset.id, asset]))
  const questions = lessonQuestionIds(lesson).flatMap((questionId) => {
    const found = getQuestionPrivate(questionId)
    return found ? [toPublicQuestion(found.question)] : []
  })
  const heroAsset = lesson.hero ? assets.get(lesson.hero) : undefined
  return {
    id: lesson.id,
    revision: lesson.revision,
    title: lesson.title,
    summary: lesson.summary,
    objectives: lesson.objectives,
    difficulty: lesson.difficulty,
    technologies: lesson.technologies,
    skills: lesson.skills,
    readingMinutes: readingMinutes(lesson),
    subject: place.subject,
    topic: place.topic,
    ...(heroAsset ? { hero: toPublicAsset(heroAsset) } : {}),
    sections: lesson.sections.map((section) => ({
      id: section.id,
      title: section.title,
      blocks: section.blocks.flatMap((block): PublicKnowledgeBlock[] => {
        if (block.kind !== 'image') return [block]
        const asset = assets.get(block.asset)
        return asset ? [{ kind: 'image', asset: toPublicAsset(asset, block.caption) }] : []
      }),
    })),
    misconceptions: lesson.misconceptions,
    takeaways: lesson.takeaways,
    reinforcement: lesson.reinforcement,
    questions,
    prerequisites: lesson.prerequisites.flatMap((prerequisiteId) => {
      const prerequisite = getKnowledgeLesson(prerequisiteId)
      return prerequisite ? [lessonLink(prerequisite)] : []
    }),
    related: {
      learn: lesson.related.learn.flatMap((challengeId) => learnLink(challengeId) ?? []),
      projects: lesson.related.projects.flatMap((projectId) => {
        const project = getProject(projectId)
        return project ? [{ id: project.id, title: project.title, path: `/projects/v2/${project.id}` }] : []
      }),
      interview: interviewLinks(lesson.related.interview),
      knowledge: lesson.related.knowledge.flatMap((lessonId) => {
        const other = getKnowledgeLesson(lessonId)
        return other ? [lessonLink(other)] : []
      }),
    },
    ...(place.previous ? { previous: place.previous } : {}),
    ...(place.next ? { next: place.next } : {}),
  }
}

/** The lesson that teaches a question, if any. */
export function getKnowledgeLessonForQuestion(questionId: string): KnowledgeLesson | undefined {
  return listKnowledgeLessons().find((lesson) => lessonQuestionIds(lesson).includes(questionId))
}
