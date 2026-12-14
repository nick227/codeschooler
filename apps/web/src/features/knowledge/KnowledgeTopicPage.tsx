import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { useCurrentUser } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { CodeBlock, RichText } from '../../components/code'
import { topicDisplayName } from '../../utils/topicLabels'
import { AuthDialog } from '../auth/AuthDialog'
import { localDraftRepository } from '../workspace/persistence/LocalDraftRepository'
import { KnowledgeFigure, type KnowledgeFigureData } from './KnowledgeFigure'
import { KnowledgeQuestionCard, type KnowledgeQuestion } from './KnowledgeQuestionCard'
import type { CheckedAnswer } from './knowledgeAnswers'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'

interface TopicLink { id: string; title: string; path: string }
interface Section {
  id: string
  title: string
  body: string
  terms: Array<{ term: string; definition: string }>
  figure?: KnowledgeFigureData
  example?: { title: string; code: { language: string; source: string }; output?: string; walkthrough: string }
  check?: string
}
interface Topic {
  id: string
  revision: number
  category: string
  title: string
  summary: string
  prerequisites: TopicLink[]
  skills: string[]
  sections: Section[]
  misconceptions: Array<{ belief: string; reality: string; fix: string; code?: { language: string; source: string } }>
  takeaways: string[]
  questions: KnowledgeQuestion[]
  related: { learn: TopicLink[]; projects: TopicLink[] }
  next?: TopicLink
}
interface CatalogItem { id: string; completed?: boolean }

const WORDS_PER_MINUTE = 200

function paragraphs(text: string) {
  return text.split(/\n\s*\n/).map((paragraph) => paragraph.trim()).filter(Boolean)
}

function readingMinutes(topic: Topic) {
  const text = [topic.summary, ...topic.sections.flatMap((section) => [section.body, section.example?.walkthrough ?? '']),
    ...topic.misconceptions.flatMap((entry) => [entry.belief, entry.reality, entry.fix])].join(' ')
  return Math.max(1, Math.round(text.split(/\s+/).length / WORDS_PER_MINUTE))
}

/**
 * A Knowledge topic: a chapter to read, with a check after the sections that
 * teach something testable and practice at the end. Nothing is locked; every
 * answer is graded on its own and counts toward the topic's completion.
 */
export function KnowledgeTopicPage() {
  const { topicId } = useParams()
  const startedAt = useRef(Date.now())
  const visit = useRef(crypto.randomUUID())
  const [results, setResults] = useState<Record<string, CheckedAnswer>>({})
  const [justCompleted, setJustCompleted] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const currentUser = useCurrentUser()

  const topic = useQuery({
    queryKey: ['knowledge-topic', topicId], enabled: Boolean(topicId),
    queryFn: async () => {
      const response = await fetch(`${API_URL}/knowledge-topics/${topicId}`)
      if (!response.ok) throw new Error('Topic unavailable')
      return (await response.json() as { data: Topic }).data
    },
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
    // A new topic starts a fresh reading: no answers carried over from the last one.
    setResults({}); setJustCompleted(false)
    startedAt.current = Date.now()
    visit.current = crypto.randomUUID()
  }, [topicId])

  const data = topic.data
  const questionsById = useMemo(() => new Map((data?.questions ?? []).map((question) => [question.id, question])), [data])
  const inlineIds = useMemo(() => new Set((data?.sections ?? []).flatMap((section) => section.check ? [section.check] : [])), [data])
  const practice = useMemo(() => (data?.questions ?? []).filter((question) => !inlineIds.has(question.id)), [data, inlineIds])
  const correctIds = Object.values(results).filter((result) => result.correct).map((result) => result.questionId)
  const completedBefore = Boolean(catalog.data?.items.find((item) => item.id === data?.id)?.completed)
  const complete = justCompleted || completedBefore

  const record = (questionId: string, result: CheckedAnswer | undefined) => {
    if (!data) return
    const next = { ...results }
    if (result) next[questionId] = result
    else delete next[questionId]
    setResults(next)
    const passed = new Set(Object.values(next).filter((entry) => entry.correct).map((entry) => entry.questionId))
    if (!justCompleted && data.questions.every((entry) => passed.has(entry.id))) {
      setJustCompleted(true)
      localDraftRepository.markCompleted(data.id, 0)
      localDraftRepository.recordEvidence({ challengeId: data.id, contentRevision: data.revision, kind: 'PRACTICE', result: 'INDEPENDENT_SUCCESS', hintsUsed: 0, attempts: 1 })
      void catalog.refetch()
    }
  }

  const renderQuestion = (question: KnowledgeQuestion, label: string) => (
    <KnowledgeQuestionCard
      key={`${visit.current}:${question.id}`}
      question={question}
      label={label}
      attemptPrefix={`topic-${visit.current}`}
      startedAt={startedAt.current}
      onResult={record}
    />
  )

  if (topic.isLoading) return <AppShell><div className="kt-page"><LoadingState label="Opening topic…" /></div></AppShell>
  if (!data) return <AppShell><div className="kt-page"><ErrorState message="This topic could not be loaded." retry={() => void topic.refetch()} /></div></AppShell>

  let figureNumber = 0
  const subject = topicDisplayName(data.category)
  const correctCount = data.questions.filter((question) => correctIds.includes(question.id)).length

  return (
    <AppShell>
      <main className="kt-page">
        <header className="kt-hero">
          <Link className="kt-hero__back" to={`/knowledge?topic=${encodeURIComponent(data.category)}`}>← Knowledge · {subject}</Link>
          <h1 className="kt-hero__title">{data.title}</h1>
          <p className="kt-hero__summary">{data.summary}</p>
          <dl className="kt-hero__facts">
            <div><dt>Reading</dt><dd>{readingMinutes(data)} min</dd></div>
            <div><dt>Sections</dt><dd>{data.sections.length}</dd></div>
            <div><dt>Questions</dt><dd>{data.questions.length}</dd></div>
            {complete ? <div className="is-complete"><dt>Status</dt><dd>Completed</dd></div> : null}
          </dl>
          {data.prerequisites.length ? (
            <p className="kt-hero__before">
              Reads best after{' '}
              {data.prerequisites.map((prerequisite, index) => (
                <span key={prerequisite.id}>{index ? ', ' : ''}<Link to={prerequisite.path}>{prerequisite.title}</Link></span>
              ))}
              .
            </p>
          ) : null}
        </header>

        <div className="kt-layout">
          <nav className="kt-contents" aria-label="In this topic">
            <p className="kt-contents__title">In this topic</p>
            <ol>
              {data.sections.map((section, index) => {
                const done = section.check ? results[section.check]?.correct : false
                return (
                  <li key={section.id} className={done ? 'is-done' : ''}>
                    <a href={`#${section.id}`}><span className="kt-contents__number">{index + 1}</span>{section.title}</a>
                  </li>
                )
              })}
              <li><a href="#mistakes"><span className="kt-contents__number" aria-hidden="true">!</span>Common mistakes</a></li>
              <li><a href="#practice"><span className="kt-contents__number" aria-hidden="true">✎</span>Practice</a></li>
            </ol>
            <p className="kt-contents__progress" aria-live="polite">
              <span className="kt-contents__meter" style={{ ['--progress' as string]: `${(correctCount / data.questions.length) * 100}%` }} />
              {correctCount} of {data.questions.length} questions correct
            </p>
          </nav>

          <article className="kt-chapter">
            {data.sections.map((section, index) => {
              const checkQuestion = section.check ? questionsById.get(section.check) : undefined
              return (
                <section key={section.id} id={section.id} className="kt-section" aria-labelledby={`${section.id}-title`}>
                  <h2 id={`${section.id}-title`} className="kt-section__title">
                    <span className="kt-section__number" aria-hidden="true">{index + 1}</span>
                    {section.title}
                  </h2>
                  <div className="kt-prose">
                    {paragraphs(section.body).map((paragraph, paragraphIndex) => (
                      <p key={paragraphIndex}><RichText text={paragraph} code="inline" /></p>
                    ))}
                  </div>
                  {section.terms.length ? (
                    <dl className="kt-terms" aria-label="Key terms">
                      {section.terms.map((entry) => (
                        <div key={entry.term} className="kt-terms__entry">
                          <dt>{entry.term}</dt>
                          <dd><RichText text={entry.definition} code="inline" /></dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                  {section.figure ? <KnowledgeFigure figure={section.figure} number={++figureNumber} /> : null}
                  {section.example ? (
                    <div className="kt-example">
                      <p className="kt-example__title"><span>Example</span>{section.example.title}</p>
                      <div className={`kt-example__run${section.example.output ? '' : ' is-code-only'}`}>
                        <CodeBlock className="kt-example__code" source={section.example.code.source} language={section.example.code.language} />
                        {section.example.output ? (
                          <div className="kt-example__output" aria-label="Output">
                            <span className="kt-example__output-label">Output</span>
                            <pre>{section.example.output}</pre>
                          </div>
                        ) : null}
                      </div>
                      <p className="kt-example__walkthrough"><RichText text={section.example.walkthrough} code="inline" /></p>
                    </div>
                  ) : null}
                  {checkQuestion ? <div className="kt-check">{renderQuestion(checkQuestion, 'Check yourself')}</div> : null}
                </section>
              )
            })}

            <section id="mistakes" className="kt-section kt-mistakes" aria-labelledby="mistakes-title">
              <h2 id="mistakes-title" className="kt-section__title">Common mistakes</h2>
              <ul className="kt-mistakes__list">
                {data.misconceptions.map((entry) => (
                  <li key={entry.belief} className="kt-mistake">
                    <p className="kt-mistake__belief"><span className="kt-mistake__tag">Tempting</span><RichText text={entry.belief} code="inline" /></p>
                    <div className="kt-mistake__truth">
                      <p><span className="kt-mistake__tag">Actually</span><RichText text={entry.reality} code="inline" /></p>
                      <p className="kt-mistake__fix"><span className="kt-mistake__tag">Instead</span><RichText text={entry.fix} code="inline" /></p>
                      {entry.code ? <CodeBlock className="kt-mistake__code" source={entry.code.source} language={entry.code.language} /> : null}
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section className="kt-section kt-takeaways" aria-labelledby="takeaways-title">
              <h2 id="takeaways-title" className="kt-section__title">Remember</h2>
              <ul>
                {data.takeaways.map((takeaway) => <li key={takeaway}><RichText text={takeaway} code="inline" /></li>)}
              </ul>
            </section>

            <section id="practice" className="kt-section kt-practice" aria-labelledby="practice-title">
              <h2 id="practice-title" className="kt-section__title">Practice</h2>
              <p className="kt-practice__intro">
                {practice.length} more {practice.length === 1 ? 'question' : 'questions'} that draw on the whole topic. Each one is checked as you answer and explains itself, so you can try any of them again.
              </p>
              <div className="kt-practice__list">
                {practice.map((question, index) => renderQuestion(question, `Practice ${index + 1} of ${practice.length}`))}
              </div>
            </section>

            {complete ? (
              <section className="kt-complete" aria-live="polite">
                <span className="kt-complete__seal" aria-hidden="true">✓</span>
                <div>
                  <h2>{justCompleted ? 'Topic complete' : 'You have completed this topic'}</h2>
                  <p>
                    {justCompleted
                      ? 'You have worked through every question in this topic. Your answers add evidence to the skills it teaches.'
                      : 'Your earlier answers already cover every question here. Read and answer again whenever you want a refresher.'}
                  </p>
                  {justCompleted && !currentUser.data ? (
                    <p><button type="button" className="text-button kt-complete__save" onClick={() => setAuthOpen(true)}>Create an account</button> to keep this progress across devices.</p>
                  ) : null}
                </div>
              </section>
            ) : null}

            <footer className="kt-next">
              {data.related.learn.length || data.related.projects.length ? (
                <div className="kt-apply">
                  <h2 className="kt-apply__title">Apply it</h2>
                  <ul>
                    {data.related.learn.map((link) => (
                      <li key={link.id}><Link to={link.path}><span className="kt-apply__kind">Learn challenge</span>{link.title}</Link></li>
                    ))}
                    {data.related.projects.map((link) => (
                      <li key={link.id}><Link to={link.path}><span className="kt-apply__kind">Project</span>{link.title}</Link></li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {data.next ? (
                <Link className="kt-next__topic" to={data.next.path}>
                  <span>Next topic</span>
                  <strong>{data.next.title} →</strong>
                </Link>
              ) : (
                <Link className="kt-next__topic" to={`/knowledge?topic=${encodeURIComponent(data.category)}`}>
                  <span>End of {subject}</span>
                  <strong>Back to Knowledge →</strong>
                </Link>
              )}
            </footer>
          </article>
        </div>
        <AuthDialog open={authOpen} onClose={() => setAuthOpen(false)} />
      </main>
    </AppShell>
  )
}
