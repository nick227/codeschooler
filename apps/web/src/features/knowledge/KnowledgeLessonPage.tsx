import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useCurrentUser } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { CodeBlock, RichText } from '../../components/code'
import { AuthDialog } from '../auth/AuthDialog'
import { sfx } from '../../audio'
import { localDraftRepository } from '../workspace/persistence/LocalDraftRepository'
import { KnowledgeFigure, VISUAL_KINDS, type KnowledgeAsset, type KnowledgeVisualData } from './KnowledgeFigure'
import { KnowledgeQuestionCard, type KnowledgeQuestion } from './KnowledgeQuestionCard'
import type { CheckedAnswer } from './knowledgeAnswers'
import { KnowledgeAudioButton, NarratedParagraph, type ReadingSentence } from './KnowledgeAudio'
import { narrationSentences } from './narrationText'
import { useKnowledgeNarration } from './useKnowledgeNarration'
import { fetchLessonProgress, readLocalReading, recordLocalReading, saveReading, type Reading, type ReadingUpdate } from './readingProgress'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'

interface LessonLink { id: string; title: string; path: string }
type Snippet = { language: string; source: string }
type ReadingBlock =
  | { kind: 'prose'; text: string }
  | { kind: 'heading'; text: string }
  | { kind: 'terms'; items: Array<{ term: string; definition: string }> }
  | { kind: 'callout'; tone: 'distinction' | 'tip' | 'warning'; title: string; text: string }
  | { kind: 'example'; title: string; code: Snippet; output?: string; walkthrough: string }
  | { kind: 'check'; question: string }
type Block = ReadingBlock | KnowledgeVisualData

interface Lesson {
  id: string
  revision: number
  title: string
  summary: string
  objectives: string[]
  difficulty: 'beginner' | 'intermediate' | 'advanced'
  technologies: string[]
  readingMinutes: number
  subject: { id: string; title: string }
  topic: { id: string; title: string; lessons: LessonLink[] }
  hero?: KnowledgeAsset
  sections: Array<{ id: string; title: string; blocks: Block[] }>
  misconceptions: Array<{ belief: string; reality: string; fix: string; code?: Snippet }>
  takeaways: string[]
  reinforcement: string[]
  questions: KnowledgeQuestion[]
  prerequisites: LessonLink[]
  related: { learn: LessonLink[]; projects: LessonLink[]; interview: LessonLink[]; knowledge: LessonLink[] }
  previous?: LessonLink
  next?: LessonLink
}
interface CatalogItem { id: string; completed?: boolean }

function paragraphs(text: string) {
  return text.split(/\n\s*\n/).map((paragraph) => paragraph.trim()).filter(Boolean)
}

const isVisual = (block: Block): block is KnowledgeVisualData => VISUAL_KINDS.has(block.kind)

/**
 * A section is laid out as runs and plates. A run is reading at a comfortable
 * measure, with its key terms beside it in the margin on wide screens; a
 * plate (a figure or a worked example) breaks out across both columns.
 */
type Layout =
  | { type: 'run'; main: ReadingBlock[]; aside: Array<Extract<ReadingBlock, { kind: 'terms' }>> }
  | { type: 'plate'; block: KnowledgeVisualData | Extract<ReadingBlock, { kind: 'example' }> }

function layoutBlocks(blocks: Block[]): Layout[] {
  const layout: Layout[] = []
  for (const block of blocks) {
    if (isVisual(block) || block.kind === 'example') { layout.push({ type: 'plate', block }); continue }
    let run = layout[layout.length - 1]
    if (!run || run.type !== 'run') { run = { type: 'run', main: [], aside: [] }; layout.push(run) }
    if (block.kind === 'terms') run.aside.push(block)
    else run.main.push(block)
  }
  return layout
}

/**
 * A Knowledge module (docs/33): one concept in a few paragraphs, at most two
 * figures and a short example, then the questions it prepares the reader for.
 * Nothing is locked and nothing must be answered to move on. Visits are
 * remembered quietly, apart from understanding, which only answers show.
 */
export function KnowledgeLessonPage() {
  const { lessonId = '' } = useParams()
  const startedAt = useRef(Date.now())
  const visit = useRef(crypto.randomUUID())
  const visited = useRef('')
  const [results, setResults] = useState<Record<string, CheckedAnswer>>({})
  const [justCompleted, setJustCompleted] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const [reading, setReading] = useState<Reading>()
  const [current, setCurrent] = useState<string>()
  const currentUser = useCurrentUser()
  const signedIn = Boolean(currentUser.data)
  const userKnown = !currentUser.isLoading

  const lesson = useQuery({
    queryKey: ['knowledge-lesson', lessonId], enabled: Boolean(lessonId),
    queryFn: async () => {
      const response = await fetch(`${API_URL}/knowledge-lessons/${encodeURIComponent(lessonId)}`)
      if (!response.ok) throw new Error('Lesson unavailable')
      return (await response.json() as { data: Lesson }).data
    },
  })

  const progress = useQuery({
    queryKey: ['knowledge-lesson-progress', lessonId], enabled: Boolean(lessonId) && signedIn,
    queryFn: () => fetchLessonProgress(lessonId),
  })

  const catalog = useQuery({
    queryKey: ['mode', 'knowledge'],
    queryFn: async () => {
      const response = await fetch(`${API_URL}/modes/knowledge`, { credentials: 'include' })
      if (!response.ok) throw new Error('Knowledge catalog unavailable')
      return (await response.json() as { data: { items: CatalogItem[] } }).data
    },
  })

  useEffect(() => {
    // A new lesson starts a fresh reading: no answers carried over from the last one.
    setResults({}); setJustCompleted(false); setCurrent(undefined); setReading(undefined)
    startedAt.current = Date.now()
    visit.current = crypto.randomUUID()
  }, [lessonId])

  const data = lesson.data
  const narrationDocument = useMemo(() => {
    const segments: ReadingSentence[] = []
    const byBlock = new Map<ReadingBlock, ReadingSentence[][]>()
    for (const section of data?.sections ?? []) {
      section.blocks.forEach((block, blockIndex) => {
        if (block.kind !== 'prose') return
        const readings = paragraphs(block.text).map((paragraph, paragraphIndex) =>
          narrationSentences(paragraph).map((text, sentenceIndex) => {
            const sentence = { id: `${section.id}:${blockIndex}:${paragraphIndex}:${sentenceIndex}`, text, index: segments.length }
            segments.push(sentence)
            return sentence
          }))
        byBlock.set(block, readings)
      })
    }
    return { segments, byBlock }
  }, [data])
  const narration = useKnowledgeNarration(narrationDocument.segments, data?.id, data?.revision)

  const recordReading = useCallback((update: Omit<ReadingUpdate, 'revision'>) => {
    if (!data) return
    const body = { revision: data.revision, ...update }
    if (signedIn) void saveReading(data.id, body).then(setReading).catch(() => undefined)
    else setReading(recordLocalReading(data.id, body))
  }, [data, signedIn])

  // A link to a section (from the catalog's "Continue reading") lands there once the lesson has rendered.
  const { hash } = useLocation()
  const target = decodeURIComponent(hash.slice(1))
  const landed = useRef('')
  useEffect(() => {
    if (!data || !target || landed.current === `${data.id}#${target}`) return
    if (!data.sections.some((section) => section.id === target)) return
    landed.current = `${data.id}#${target}`
    requestAnimationFrame(() => document.getElementById(target)?.scrollIntoView({ block: 'start' }))
  }, [data, target])

  // Count one visit per opening.
  useEffect(() => {
    if (!data || !userKnown || visited.current === data.id) return
    if (signedIn && !progress.isFetched) return
    visited.current = data.id
    const before = signedIn ? progress.data?.reading : readLocalReading(data.id)
    setReading(before)
    recordReading({ visits: 1 })
  }, [data, userKnown, signedIn, progress.isFetched, progress.data, recordReading])

  // Follow the section being read, for the contents rail and for resuming later.
  useEffect(() => {
    if (!data || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
      if (visible[0]) setCurrent(visible[0].target.id)
    }, { rootMargin: '-15% 0px -70% 0px' })
    for (const section of data.sections) {
      const element = document.getElementById(section.id)
      if (element) observer.observe(element)
    }
    return () => observer.disconnect()
  }, [data])

  useEffect(() => {
    if (!current || visited.current !== data?.id || current === reading?.position) return
    const timer = window.setTimeout(() => recordReading({ position: current }), 1500)
    return () => window.clearTimeout(timer)
  }, [current, data?.id, reading?.position, recordReading])

  const questionsById = useMemo(() => new Map((data?.questions ?? []).map((question) => [question.id, question])), [data])
  const earlier = useMemo(() => new Map((progress.data?.questions ?? []).map((entry) => [entry.questionId, entry.status])), [progress.data])
  const reinforcement = useMemo(() => (data?.reinforcement ?? []).flatMap((id) => questionsById.get(id) ?? []), [data, questionsById])
  const completedBefore = Boolean(catalog.data?.items.find((item) => item.id === data?.id)?.completed) || Boolean(progress.data?.completed)

  const restoredById = useMemo(() => new Map((progress.data?.questions ?? []).flatMap((entry) => entry.review ? [[entry.questionId, {
    selected: entry.review.selected,
    result: { questionId: entry.questionId, correct: true, explanation: entry.review.explanation, expected: entry.review.expected, feedback: entry.review.feedback },
  }] as const] : [])), [progress.data])

  const record = (questionId: string, result: CheckedAnswer) => {
    if (!data) return
    // Once a question has been answered correctly, a later wrong pick does not take that back.
    if (!result.correct && results[questionId]?.correct) return
    const next = { ...results, [questionId]: result }
    setResults(next)
    const isPassed = (id: string) => next[id]?.correct ?? earlier.get(id) === 'correct'
    if (!justCompleted && !completedBefore && data.questions.every((question) => isPassed(question.id))) {
      setJustCompleted(true)
      sfx.emit('knowledge.completed')
      localDraftRepository.markCompleted(data.id, 0)
      localDraftRepository.recordEvidence({ challengeId: data.id, contentRevision: data.revision, kind: 'PRACTICE', result: 'INDEPENDENT_SUCCESS', hintsUsed: 0, attempts: 1 })
      void catalog.refetch()
      if (signedIn) void progress.refetch()
    }
  }

  const renderQuestion = (question: KnowledgeQuestion) => (
    <KnowledgeQuestionCard
      key={`${visit.current}:${question.id}`}
      question={question}
      attemptPrefix={`lesson-${visit.current}`}
      startedAt={startedAt.current}
      onResult={record}
      restored={restoredById.get(question.id)}
    />
  )

  if (lesson.isLoading) return <AppShell><div className="kl"><LoadingState label="Opening lesson…" /></div></AppShell>
  if (!data) return <AppShell><div className="kl"><ErrorState message="This lesson could not be loaded." retry={() => void lesson.refetch()} /></div></AppShell>

  const subjectPath = `/knowledge?topic=${encodeURIComponent(data.subject.id)}`
  const related = [
    ...data.related.learn.map((link) => ({ ...link, kind: 'learn' })),
    ...data.related.projects.map((link) => ({ ...link, kind: 'project' })),
    ...data.related.interview.map((link) => ({ ...link, kind: 'interview' })),
    ...data.related.knowledge.map((link) => ({ ...link, kind: 'lesson' })),
  ]

  const renderReading = (block: ReadingBlock, key: number): ReactNode => {
    switch (block.kind) {
      case 'prose':
        return <div key={key} className="kl-prose">{narrationDocument.byBlock.get(block)?.map((sentences, index) => <NarratedParagraph key={index} sentences={sentences} narration={narration} />)}</div>
      case 'heading':
        return <h3 key={key} className="kl-subhead">{block.text}</h3>
      case 'terms':
        return <Terms key={key} block={block} />
      case 'callout':
        return (
          <aside key={key} className={`kl-callout kl-callout--${block.tone}`}>
            <p className="kl-callout__title">{block.title}</p>
            <p className="kl-callout__text"><RichText text={block.text} code="inline" /></p>
          </aside>
        )
      case 'check': {
        const question = questionsById.get(block.question)
        return question ? <div key={key} className="kl-check">{renderQuestion(question)}</div> : null
      }
      default:
        return null
    }
  }

  return (
    <AppShell>
      <div className="kl">
        <header className="kl-hero">
          <nav className="kl-crumbs" aria-label="Breadcrumb">
            <Link to="/knowledge">Knowledge</Link>
            <span aria-hidden="true">/</span>
            <Link to={subjectPath}>{data.subject.title}</Link>
          </nav>
        </header>

        <article className="kl-body">
          {/* Reading first: on the left on wide screens, above the questions on narrow ones. */}
          <div className={`kl-spread${reinforcement.length ? '' : ' is-reading-only'}`}>
          <div className="kl-reading">
          {/* The title belongs to the reading column, so it never runs under the Review panel and its top shares an eyeline with the panel. */}
          <div className="kl-title-row">
            <h1 className="kl-hero__title">{data.title}</h1>
            <KnowledgeAudioButton narration={narration} />
          </div>
          {narration.state.status === 'error' ? <p className="kl-audio-error" role="status">Audio stopped. Select Play to try again.</p> : null}
          {data.sections.map((section) => (
            <section key={section.id} id={section.id} className="kl-section" aria-label={section.title}>
              {data.sections.length > 1 ? <h2 className="kl-section__title">{section.title}</h2> : null}
              {layoutBlocks(section.blocks).map((part, partIndex) => {
                if (part.type === 'plate') {
                  return part.block.kind === 'example'
                    ? <Example key={partIndex} block={part.block} />
                    : <KnowledgeFigure key={partIndex} figure={part.block} />
                }
                return (
                  <div key={partIndex} className="kl-run">
                    {part.main.map(renderReading)}
                    {part.aside.map((terms, termIndex) => <Terms key={termIndex} block={terms} />)}
                  </div>
                )
              })}
            </section>
          ))}
          </div>

          {reinforcement.length ? (
            <section className="kl-section kl-practice" aria-labelledby="practice-title">
              <h2 id="practice-title" className="kl-section__title">Review</h2>
              <div className="kl-practice__list">
                {reinforcement.map((question) => renderQuestion(question))}
              </div>
            </section>
          ) : null}
          </div>

          {justCompleted && !signedIn ? (
            <p className="kl-note">
              Every question here is answered. <button type="button" className="text-button" onClick={() => setAuthOpen(true)}>Create an account</button> to keep this progress across devices.
            </p>
          ) : null}

          <footer className="kl-next">
            {/* Same-size Previous and Next buttons at the edges, each with its destination's title beside it. */}
            <nav className="kl-pager" aria-label="Modules">
              {data.previous ? (
                <div className="kl-pager__side">
                  <Link className="kl-pager__button" to={data.previous.path} aria-label={`Previous: ${data.previous.title}`}>← Previous</Link>
                  <Link className="kl-pager__title" to={data.previous.path} tabIndex={-1} aria-hidden="true">{data.previous.title}</Link>
                </div>
              ) : <span />}
              <div className="kl-pager__side is-next">
                <Link className="kl-pager__title" to={data.next?.path ?? subjectPath} onClick={() => sfx.emit('knowledge.next')} tabIndex={-1} aria-hidden="true">{data.next?.title ?? `Back to ${data.subject.title}`}</Link>
                <Link className="kl-pager__button is-next" to={data.next?.path ?? subjectPath} onClick={() => sfx.emit('knowledge.next')} aria-label={data.next ? `Next: ${data.next.title}` : `Back to ${data.subject.title}`}>Next →</Link>
              </div>
            </nav>
            {related.length ? (
              <p className="kl-related">
                <span>Related:</span>
                {related.map((link) => <Link key={`${link.kind}:${link.id}`} to={link.path}>{link.title}</Link>)}
              </p>
            ) : null}
          </footer>
        </article>
        <AuthDialog open={authOpen} onClose={() => setAuthOpen(false)} />
      </div>
    </AppShell>
  )
}

function Terms({ block }: { block: Extract<ReadingBlock, { kind: 'terms' }> }) {
  return (
    <dl className="kl-terms">
      {block.items.map((entry) => (
        <div key={entry.term} className="kl-terms__entry">
          <dt><RichText text={entry.term} code="inline" /></dt>
          <dd><RichText text={entry.definition} code="inline" /></dd>
        </div>
      ))}
    </dl>
  )
}

function Example({ block }: { block: Extract<ReadingBlock, { kind: 'example' }> }) {
  return (
    <div className="kl-example">
      <p className="kl-example__title">{block.title}</p>
      <div className="kl-example__run">
        <CodeBlock className="kl-example__code" source={block.code.source} language={block.code.language} />
        {block.output ? (
          <div className="kl-example__output" aria-label="Output">
            <span className="kl-example__output-label">Output</span>
            <pre>{block.output}</pre>
          </div>
        ) : null}
      </div>
      <p className="kl-example__walkthrough"><RichText text={block.walkthrough} code="inline" /></p>
    </div>
  )
}
