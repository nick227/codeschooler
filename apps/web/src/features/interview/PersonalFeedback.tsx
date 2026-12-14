import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useInterviewAssessment, useRequestInterviewAssessment, type InterviewAssessment } from '@code-trainer/sdk'
import { RichText } from '../../components/code'
import { allowanceText } from './allowance'

const ASPECT = { approach: 'Approach', 'edge-cases': 'Edge cases', readability: 'Readability' } as const

/**
 * Personalized feedback on a completed, saved interview (docs/27 §7). One
 * explicit request; the deterministic review above never depends on it, and
 * when AI is off nothing here is shown. Model-written notes go through
 * RichText, so `inline code` and ```fenced``` blocks render as code.
 */
export function PersonalFeedback({ sessionId }: { sessionId: string }) {
  const state = useInterviewAssessment(sessionId, true)
  const request = useRequestInterviewAssessment(sessionId)
  const [agreed, setAgreed] = useState(false)
  const data = state.data
  if (!data || (!data.available && !data.assessment) || data.ineligible === 'nothing-to-assess') return null

  return (
    <section className="interview-ai-feedback" aria-labelledby="personal-feedback-heading">
      <h2 id="personal-feedback-heading">Personalized feedback</h2>
      {data.assessment ? <Feedback assessment={data.assessment} /> : data.ineligible === 'not-completed' ? (
        <p className="interview-muted">Available once you finish the interview.</p>
      ) : (
        <>
          <p>One AI request reads your written answers and code and points out what is specific to you. It never changes your results above.</p>
          {!data.consent ? (
            <label className="resume-consult__consent">
              <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
              <span>Send my written answers and code (never audio){data.includesResume ? ', and the résumé points this interview asked about,' : ''} to our AI provider (OpenAI). It is not used to train models.</span>
            </label>
          ) : null}
          <div className="resume-consult__actions">
            <button type="button" className="primary-button" disabled={(!data.consent && !agreed) || request.isPending || data.remaining === 0} onClick={() => request.mutate({ grantConsent: !data.consent })}>
              {request.isPending ? 'Preparing feedback…' : 'Get personalized feedback'}
            </button>
            <span className="interview-muted">{allowanceText(data, 'feedback requests')}</span>
          </div>
          {request.error ? <p className="interview-setup__error" role="alert">{(request.error as Error).message}</p> : null}
        </>
      )}
    </section>
  )
}

function List({ title, items }: { title: string; items: string[] }) {
  return items.length ? <div><h4>{title}</h4><ul>{items.map((item, index) => <li key={index}><RichText text={item} /></li>)}</ul></div> : null
}

function Feedback({ assessment }: { assessment: InterviewAssessment }) {
  const { overall } = assessment
  return (
    <div className="interview-ai-feedback__body">
      <p className="interview-muted">
        AI observations on your answers, {new Date(assessment.createdAt).toLocaleDateString()}. Practice feedback, not a hiring judgment.
        {assessment.demo ? ' Demo feedback from the scripted test provider, not a real model.' : ''}
      </p>
      {overall.communication.length + overall.technical.length + overall.experience.length ? (
        <div className="interview-ai-feedback__overall">
          <List title="Communication" items={overall.communication} />
          <List title="Technical" items={overall.technical} />
          <List title="Your experience" items={overall.experience} />
        </div>
      ) : null}
      {assessment.answers.map((answer) => (
        <article key={answer.itemId} className="interview-ai-feedback__item">
          <h3><RichText text={answer.question} /></h3>
          {answer.strengths.length ? (
            <div><h4>What worked</h4><ul>{answer.strengths.map((entry, index) => <li key={index}><strong>{entry.criterion}.</strong> <RichText text={entry.note} /><blockquote>{entry.quote}</blockquote></li>)}</ul></div>
          ) : null}
          {answer.gaps.length ? (
            <div><h4>What was missing</h4><ul>{answer.gaps.map((entry, index) => <li key={index}><strong>{entry.criterion}.</strong> <RichText text={entry.note} /></li>)}</ul></div>
          ) : null}
          {answer.misconceptions.length ? (
            <div><h4>Worth correcting</h4><ul>{answer.misconceptions.map((entry, index) => <li key={index}><blockquote>{entry.quote}</blockquote><RichText text={entry.correction} /></li>)}</ul></div>
          ) : null}
          <List title="Try next time" items={answer.suggestions} />
          <List title="Other approaches" items={answer.alternatives} />
        </article>
      ))}
      {assessment.code.filter((entry) => entry.comments.length).map((entry) => (
        <article key={entry.itemId} className="interview-ai-feedback__item">
          <h3>{entry.task}</h3>
          <p className="interview-muted">Code review. Whether it works comes only from the checks above.</p>
          <ul>{entry.comments.map((comment, index) => <li key={index}><strong>{ASPECT[comment.aspect]}.</strong> <RichText text={comment.note} /></li>)}</ul>
        </article>
      ))}
      {assessment.nextSteps.length ? (
        <div className="interview-ai-feedback__item">
          <h3>Practise next</h3>
          <ul>
            {assessment.nextSteps.map((step) => (
              <li key={step.subjectId}>
                <strong>{step.title}.</strong> {step.reason}{' '}
                {[...step.learn.map((link) => <Link key={link.href} to={link.href}>Learn: {link.title}</Link>), ...step.knowledge.map((link) => <Link key={link.href} to={link.href}>Knowledge: {link.title}</Link>)].flatMap((link, index) => (index ? [' · ', link] : [link]))}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
