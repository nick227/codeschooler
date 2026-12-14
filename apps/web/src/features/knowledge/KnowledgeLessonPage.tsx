import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useCurrentUser } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { CodeBlock, RichText } from '../../components/code'
import { AuthDialog } from '../auth/AuthDialog'
import { localDraftRepository } from '../workspace/persistence/LocalDraftRepository'
import { AssetImage, KnowledgeFigure, VISUAL_KINDS, type KnowledgeAsset, type KnowledgeVisualData } from './KnowledgeFigure'
import { KnowledgeQuestionCard, type KnowledgeQuestion } from './KnowledgeQuestionCard'
import type { CheckedAnswer } from './knowledgeAnswers'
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

const DIFFICULTY = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' } as const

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

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })
}

/**
 * A Knowledge lesson (docs/33): substantial reading first, with figures,
 * worked examples and common mistakes, then questions that reinforce it.
 * Nothing is locked and nothing must be answered to read on. Reading is
 * remembered (where you left off, whether you marked it read) separately
 * from understanding, which only answered questions demonstrate.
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
  const [resumeFrom, setResumeFrom] = useState<string>()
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
    setResults({}); setJustCompleted(false); setResumeFrom(undefined); setCurrent(undefined); setReading(undefined)
    startedAt.current = Date.now()
    visit.current = crypto.randomUUID()
  }, [lessonId])

  const data = lesson.data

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

  // Count one visit per opening, and offer to resume where the reader left off.
  useEffect(() => {
    if (!data || !userKnown || visited.current === data.id) return
    if (signedIn && !progress.isFetched) return
    visited.current = data.id
    const before = signedIn ? progress.data?.reading : readLocalReading(data.id)
    const firstSection = data.sections[0]?.id
    const arrivedAtSection = data.sections.some((section) => section.id === target)
    if (!arrivedAtSection && before?.position && before.position !== firstSection && data.sections.some((section) => section.id === before.position)) setResumeFrom(before.position)
    setReading(before)
    recordReading({ visits: 1 })
  }, [data, userKnown, signedIn, progress.isFetched, progress.data, recordReading, target])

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
  const passed = (questionId: string) => results[questionId]?.correct ?? earlier.get(questionId) === 'correct'
  const correctCount = (data?.questions ?? []).filter((question) => passed(question.id)).length
  const completedBefore = Boolean(catalog.data?.items.find((item) => item.id === data?.id)?.completed) || Boolean(progress.data?.completed)
  const complete = justCompleted || completedBefore

  const record = (questionId: string, result: CheckedAnswer | undefined) => {
    if (!data) return
    const next = { ...results }
    if (result) next[questionId] = result
    else delete next[questionId]
    setResults(next)
    const isPassed = (id: string) => next[id]?.correct ?? earlier.get(id) === 'correct'
    if (!justCompleted && !completedBefore && data.questions.every((question) => isPassed(question.id))) {
      setJustCompleted(true)
      localDraftRepository.markCompleted(data.id, 0)
      localDraftRepository.recordEvidence({ challengeId: data.id, contentRevision: data.revision, kind: 'PRACTICE', result: 'INDEPENDENT_SUCCESS', hintsUsed: 0, attempts: 1 })
      void catalog.refetch()
      if (signedIn) void progress.refetch()
    }
  }

  const renderQuestion = (question: KnowledgeQuestion, label: string) => (
    <KnowledgeQuestionCard
      key={`${visit.current}:${question.id}`}
      question={question}
      label={label}
      attemptPrefix={`lesson-${visit.current}`}
      startedAt={startedAt.current}
      onResult={record}
      previously={earlier.get(question.id) === 'unanswered' ? undefined : earlier.get(question.id) as 'correct' | 'incorrect' | undefined}
    />
  )

  if (lesson.isLoading) return <AppShell><div className="kl"><LoadingState label="Opening lesson…" /></div></AppShell>
  if (!data) return <AppShell><div className="kl"><ErrorState message="This lesson could not be loaded." retry={() => void lesson.refetch()} /></div></AppShell>

  let figureNumber = 0
  const subjectPath = `/knowledge?topic=${encodeURIComponent(data.subject.id)}`
  const resumeSection = data.sections.find((section) => section.id === resumeFrom)
  const sectionIndex = Math.max(0, data.sections.findIndex((section) => section.id === current))
  const related = [
    ...data.related.learn.map((link) => ({ ...link, kind: 'Learn challenge' })),
    ...data.related.projects.map((link) => ({ ...link, kind: 'Project' })),
    ...data.related.interview.map((link) => ({ ...link, kind: 'Mock interview' })),
    ...data.related.knowledge.map((link) => ({ ...link, kind: 'Lesson' })),
  ]

  const renderReading = (block: ReadingBlock, key: number): ReactNode => {
    switch (block.kind) {
      case 'prose':
        return <div key={key} className="kl-prose">{paragraphs(block.text).map((paragraph, index) => <p key={index}><RichText text={paragraph} code="inline" /></p>)}</div>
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
        return question ? <div key={key} className="kl-check">{renderQuestion(question, 'Check your understanding')}</div> : null
      }
      default:
        return null
    }
  }

  return (
    <AppShell>
      <div className="kl">
        <header className={`kl-hero${data.hero ? ' has-art' : ''}`}>
          <div className="kl-hero__text">
            <nav className="kl-crumbs" aria-label="Breadcrumb">
              <Link to="/knowledge">Knowledge</Link>
              <span aria-hidden="true">/</span>
              <Link to={subjectPath}>{data.subject.title}</Link>
              <span aria-hidden="true">/</span>
              <span>{data.topic.title}</span>
            </nav>
            <h1 className="kl-hero__title">{data.title}</h1>
            <p className="kl-hero__summary">{data.summary}</p>
            <p className="kl-hero__meta">
              <span>{data.readingMinutes} min read</span>
              <span>{DIFFICULTY[data.difficulty]}</span>
              {data.technologies.length ? <span>{data.technologies.join(', ')}</span> : null}
              {complete ? <span className="is-complete">Completed</span> : reading?.readAt ? <span className="is-read">Read</span> : null}
            </p>
            {resumeSection ? (
              <a className="kl-resume" href={`#${resumeSection.id}`} onClick={() => setResumeFrom(undefined)}>
                <span>Continue where you left off</span>
                <strong>{resumeSection.title} →</strong>
              </a>
            ) : null}
          </div>
          {data.hero ? (
            <figure className="kl-hero__art">
              <div className="kl-hero__frame"><AssetImage asset={data.hero} eager /></div>
              <figcaption><RichText text={data.hero.caption} code="inline" />{data.hero.attribution ? <span className="kf__credit">{data.hero.attribution}</span> : null}</figcaption>
            </figure>
          ) : null}
        </header>

        <div className="kl-layout">
          <nav className="kl-rail" aria-label="In this lesson">
            <p className="kl-rail__title">In this lesson</p>
            <ol className="kl-rail__list">
              {data.sections.map((section, index) => (
                <li key={section.id} className={current === section.id ? 'is-current' : ''}>
                  <a href={`#${section.id}`} aria-current={current === section.id ? 'location' : undefined}>
                    <span className="kl-rail__number">{index + 1}</span>{section.title}
                  </a>
                </li>
              ))}
              {data.misconceptions.length ? <li><a href="#mistakes"><span className="kl-rail__number" aria-hidden="true">·</span>Common mistakes</a></li> : null}
              {reinforcement.length ? <li><a href="#practice"><span className="kl-rail__number" aria-hidden="true">·</span>Practice</a></li> : null}
            </ol>
            <div className="kl-rail__progress" aria-live="polite">
              <p>{reading?.readAt ? `Read on ${formatDate(reading.readAt)}` : `Reading section ${sectionIndex + 1} of ${data.sections.length}`}</p>
              <p>
                <span className="kl-rail__meter" style={{ ['--progress' as string]: `${(correctCount / Math.max(1, data.questions.length)) * 100}%` }} />
                {correctCount} of {data.questions.length} questions answered correctly
              </p>
            </div>
          </nav>

          <article className="kl-body">
            <section className="kl-objectives" aria-labelledby="objectives-title">
              <h2 id="objectives-title" className="kl-objectives__title">In this lesson you will learn to</h2>
              <ul>{data.objectives.map((objective) => <li key={objective}><RichText text={objective} code="inline" /></li>)}</ul>
              {data.prerequisites.length ? (
                <p className="kl-objectives__before">
                  Reads best after{' '}
                  {data.prerequisites.map((prerequisite, index) => (
                    <span key={prerequisite.id}>{index ? ', ' : ''}<Link to={prerequisite.path}>{prerequisite.title}</Link></span>
                  ))}
                  , but nothing here is locked.
                </p>
              ) : null}
            </section>

            {data.sections.map((section, index) => (
              <section key={section.id} id={section.id} className="kl-section" aria-labelledby={`${section.id}-title`}>
                <header className="kl-section__head">
                  <span className="kl-section__number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                  <h2 id={`${section.id}-title`} className="kl-section__title">{section.title}</h2>
                </header>
                {layoutBlocks(section.blocks).map((part, partIndex) => {
                  if (part.type === 'plate') {
                    return part.block.kind === 'example'
                      ? <Example key={partIndex} block={part.block} />
                      : <KnowledgeFigure key={partIndex} figure={part.block} number={++figureNumber} />
                  }
                  const main = part.main.map(renderReading)
                  return (
                    <div key={partIndex} className={`kl-run${part.aside.length && part.main.length ? ' has-aside' : ''}`}>
                      <div className="kl-run__main">{part.main.length ? main : part.aside.map((terms, termIndex) => <Terms key={termIndex} block={terms} />)}</div>
                      {part.aside.length && part.main.length ? (
                        <aside className="kl-run__aside" aria-label="Key terms">
                          {part.aside.map((terms, termIndex) => <Terms key={termIndex} block={terms} />)}
                        </aside>
                      ) : null}
                    </div>
                  )
                })}
              </section>
            ))}

            {data.misconceptions.length ? (
              <section id="mistakes" className="kl-section kl-mistakes" aria-labelledby="mistakes-title">
                <header className="kl-section__head">
                  <span className="kl-section__number is-quiet" aria-hidden="true">!</span>
                  <h2 id="mistakes-title" className="kl-section__title">Common mistakes</h2>
                </header>
                <ul className="kl-mistakes__list">
                  {data.misconceptions.map((entry) => (
                    <li key={entry.belief} className="kl-mistake">
                      <p className="kl-mistake__belief"><span className="kl-mistake__tag">It is tempting to think</span><RichText text={entry.belief} code="inline" /></p>
                      <div className="kl-mistake__truth">
                        <p><span className="kl-mistake__tag">In fact</span><RichText text={entry.reality} code="inline" /></p>
                        <p className="kl-mistake__fix"><span className="kl-mistake__tag">So instead</span><RichText text={entry.fix} code="inline" /></p>
                        {entry.code ? <CodeBlock className="kl-mistake__code" source={entry.code.source} language={entry.code.language} /> : null}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {data.takeaways.length ? (
              <section className="kl-takeaways" aria-labelledby="takeaways-title">
                <h2 id="takeaways-title" className="kl-takeaways__title">Remember</h2>
                <ul>{data.takeaways.map((takeaway) => <li key={takeaway}><RichText text={takeaway} code="inline" /></li>)}</ul>
              </section>
            ) : null}

            <section className="kl-finished" aria-label="Reading progress">
              {reading?.readAt ? (
                <>
                  <p><strong>You marked this lesson read on {formatDate(reading.readAt)}.</strong> Come back to it any time.</p>
                  <button type="button" className="text-button" onClick={() => recordReading({ read: false })}>Mark as not read</button>
                </>
              ) : (
                <>
                  <p><strong>Finished reading?</strong> Mark it so you can see what you have read. It doesn’t count as answering anything.</p>
                  <button type="button" className="secondary-button" onClick={() => recordReading({ read: true })}>Mark lesson as read</button>
                </>
              )}
            </section>

            {reinforcement.length ? (
              <section id="practice" className="kl-section kl-practice" aria-labelledby="practice-title">
                <header className="kl-section__head">
                  <span className="kl-section__number is-quiet" aria-hidden="true">?</span>
                  <h2 id="practice-title" className="kl-section__title">Practice what you read</h2>
                </header>
                <p className="kl-practice__intro">
                  Each question is checked as soon as you answer it, and every answer explains itself. Take them in any order and try any of them again.
                </p>
                <div className="kl-practice__list">
                  {reinforcement.map((question, index) => renderQuestion(question, `Question ${index + 1} of ${reinforcement.length}`))}
                </div>
              </section>
            ) : null}

            {complete ? (
              <section className="kl-complete" aria-live="polite">
                <span className="kl-complete__seal" aria-hidden="true">✓</span>
                <div>
                  <h2>{justCompleted ? 'Lesson complete' : 'You have completed this lesson'}</h2>
                  <p>
                    {justCompleted
                      ? 'You have answered every question in this lesson correctly. Those answers count toward the skills it teaches.'
                      : 'Your earlier answers already cover every question here. Read and answer again whenever you want a refresher.'}
                  </p>
                  {justCompleted && !signedIn ? (
                    <p><button type="button" className="text-button kl-complete__save" onClick={() => setAuthOpen(true)}>Create an account</button> to keep this progress across devices.</p>
                  ) : null}
                </div>
              </section>
            ) : null}

            <footer className="kl-next">
              {related.length ? (
                <div className="kl-related">
                  <h2 className="kl-related__title">Keep going</h2>
                  <ul>
                    {related.map((link) => (
                      <li key={`${link.kind}:${link.id}`}><Link to={link.path}><span className="kl-related__kind">{link.kind}</span>{link.title}</Link></li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <div className="kl-pager">
                {data.previous ? <Link className="kl-pager__link" to={data.previous.path}><span>Previous lesson</span><strong>← {data.previous.title}</strong></Link> : null}
                {data.next ? (
                  <Link className="kl-pager__link is-next" to={data.next.path}><span>Next lesson</span><strong>{data.next.title} →</strong></Link>
                ) : (
                  <Link className="kl-pager__link is-next" to={subjectPath}><span>End of {data.subject.title}</span><strong>Back to Knowledge →</strong></Link>
                )}
              </div>
            </footer>
          </article>
        </div>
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
      <p className="kl-example__title"><span>Worked example</span>{block.title}</p>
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
