import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useCurrentUser } from '@code-trainer/sdk'
import { fetchReadings, localReadingsByRecency, type Reading } from './readingProgress'

/**
 * The Knowledge catalog body for one subject (docs/33): lessons grouped by
 * library topic, each with its summary, reading time and where the reader is.
 * Reading state (blue) and answered questions (green) are shown apart, because
 * opening or finishing a lesson is not the same as understanding it.
 */

export interface CatalogLesson {
  id: string
  title: string
  summary: string
  readingMinutes?: number
  level?: 'beginner' | 'intermediate' | 'advanced'
  technologies?: string[]
  lessonTopic?: { id: string; title: string }
  sections?: Array<{ id: string; title: string }>
}

const LEVEL: Record<NonNullable<CatalogLesson['level']>, string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' }

const lessonPath = (id: string, section?: string) => `/knowledge/lessons/${encodeURIComponent(id)}${section ? `#${section}` : ''}`
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })

/** The reader's lesson activity: from the account when signed in, otherwise from this device. */
export function useLessonReadings() {
  const user = useCurrentUser()
  const signedIn = Boolean(user.data)
  const server = useQuery({
    queryKey: ['knowledge-reading'], enabled: signedIn, refetchOnMount: 'always',
    queryFn: fetchReadings,
  })
  // Local records are read on every render of the catalog: they are small and change while reading.
  const local = signedIn || user.isLoading ? [] : localReadingsByRecency()
  const readings = signedIn ? (server.data ?? []) : local
  return useMemo(() => new Map(readings.map((reading) => [reading.lessonId, reading])), [readings])
}

interface Place { section: { id: string; title: string }; index: number; total: number }

/** Where an unfinished reading stopped, when that is past the opening section. */
function placeOf(lesson: CatalogLesson, reading?: Reading): Place | undefined {
  if (!reading?.position || reading.readAt) return undefined
  const sections = lesson.sections ?? []
  const index = sections.findIndex((section) => section.id === reading.position)
  if (index <= 0) return undefined
  return { section: sections[index]!, index: index + 1, total: sections.length }
}

/** The most recent lesson left part-way, anywhere in the library. */
export function ResumeReading({ lessons, readings }: { lessons: CatalogLesson[]; readings: Map<string, Reading> }) {
  const byId = new Map(lessons.map((lesson) => [lesson.id, lesson]))
  const latest = [...readings.values()]
    .sort((a, b) => b.lastVisitedAt.localeCompare(a.lastVisitedAt))
    .map((reading) => ({ reading, lesson: byId.get(reading.lessonId) }))
    .find(({ lesson, reading }) => lesson && placeOf(lesson, reading))
  if (!latest?.lesson) return null
  const place = placeOf(latest.lesson, latest.reading)!
  return (
    <Link className="kc-resume" to={lessonPath(latest.lesson.id, place.section.id)}>
      <span className="kc-resume__eyebrow">Pick up where you left off</span>
      <strong className="kc-resume__title">{latest.lesson.title}</strong>
      <span className="kc-resume__place">Section {place.index} of {place.total}: {place.section.title}</span>
      <span className="kc-resume__action" aria-hidden="true">Continue reading →</span>
    </Link>
  )
}

export function KnowledgeLessonList({ lessons, readings, isComplete }: {
  lessons: CatalogLesson[]
  readings: Map<string, Reading>
  isComplete: (lessonId: string) => boolean
}) {
  const groups = useMemo(() => {
    const ordered: Array<{ id: string; title?: string; lessons: CatalogLesson[] }> = []
    for (const lesson of lessons) {
      const id = lesson.lessonTopic?.id ?? ''
      const group = ordered.find((entry) => entry.id === id)
      if (group) group.lessons.push(lesson)
      else ordered.push({ id, title: lesson.lessonTopic?.title, lessons: [lesson] })
    }
    return ordered
  }, [lessons])

  return (
    <div className="kc">
      {groups.map((group) => (
        <section key={group.id} className="kc-topic" aria-label={group.title}>
          {group.title ? <h3 className="kc-topic__title">{group.title}</h3> : null}
          <ol className="kc-lessons">
            {group.lessons.map((lesson) => (
              <LessonRow key={lesson.id} lesson={lesson} reading={readings.get(lesson.id)} complete={isComplete(lesson.id)} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}

function LessonRow({ lesson, reading, complete }: { lesson: CatalogLesson; reading?: Reading; complete: boolean }) {
  const place = placeOf(lesson, reading)
  const meta = [
    lesson.readingMinutes ? `${lesson.readingMinutes} min read` : undefined,
    lesson.level ? LEVEL[lesson.level] : undefined,
    lesson.technologies?.length ? lesson.technologies.join(', ') : undefined,
  ].filter(Boolean)
  const state = reading?.readAt ? `Read on ${day(reading.readAt)}`
    : place ? `Stopped at section ${place.index} of ${place.total}`
    : reading ? 'Started'
    : undefined
  const action = place ? 'Continue reading' : reading?.readAt ? 'Read again' : reading ? 'Continue reading' : 'Start reading'

  return (
    <li className={`kc-lesson${reading ? ' is-opened' : ''}`}>
      <Link className="kc-lesson__link" to={lessonPath(lesson.id, place?.section.id)}>
        <span className="kc-lesson__title">{lesson.title}</span>
        <span className="kc-lesson__summary">{lesson.summary}</span>
        <span className="kc-lesson__foot">
          {meta.length ? <span className="kc-lesson__meta">{meta.join(' · ')}</span> : null}
          {state ? <span className={`kc-lesson__state${reading?.readAt ? ' is-read' : ''}`}>{state}</span> : null}
          {complete ? <span className="kc-lesson__complete">All questions answered</span> : null}
          <span className="kc-lesson__action" aria-hidden="true">{action} →</span>
        </span>
      </Link>
    </li>
  )
}
