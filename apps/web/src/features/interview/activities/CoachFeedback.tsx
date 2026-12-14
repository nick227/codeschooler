import { Link } from 'react-router-dom'
import type { InterviewEvaluation } from '@code-trainer/sdk'
import { RichText } from '../../../components/code'

const RESULT_LABEL = { correct: 'Correct', partial: 'Partly right', incorrect: 'Not quite', skipped: 'Skipped', answered: 'Discussed', unrecognized: 'Not matched' } as const

/**
 * The Coach's teaching material for one answer: in the room during Guided
 * interviews, and for every question in the review. Mock interviews only
 * confirm that the answer was recorded.
 */
export function CoachFeedback({ evaluation, guided, compact = false }: { evaluation: InterviewEvaluation; guided: boolean; compact?: boolean }) {
  const coach = evaluation.coach
  if (!guided || !coach) {
    return <p className="interview-feedback interview-feedback--neutral" role="status">{evaluation.result === 'skipped' ? 'Skipped. ' : 'Answer recorded. '}Feedback is in your review.</p>
  }
  return (
    <section className={`interview-feedback interview-feedback--${evaluation.result}${compact ? ' is-compact' : ''}`} aria-label="Coach feedback">
      <p className="interview-feedback__result"><span className="interview-coach-label">Coach</span> {RESULT_LABEL[evaluation.result]}
        {evaluation.detail?.checksTotal ? ` · ${evaluation.detail.checksPassed ?? 0} of ${evaluation.detail.checksTotal} checks passed` : ''}
        {evaluation.detail?.keyPointsTotal ? ` · ${evaluation.detail.keyPointsCovered ?? 0} of ${evaluation.detail.keyPointsTotal} key points mentioned (scored by key terms in an earlier version)` : ''}
      </p>
      {evaluation.result === 'answered' ? <p className="interview-muted">Discussion questions aren't graded. Compare your answer with what interviewers look for below.</p> : null}
      {evaluation.result === 'unrecognized' ? <p className="interview-muted">We couldn't match this answer automatically, so it isn't marked wrong. Compare it with the expected answer.</p> : null}
      {coach.correctAnswer?.length && evaluation.result !== 'correct' ? <div className="interview-feedback__text"><strong>{evaluation.result === 'unrecognized' ? 'Expected answer' : 'Answer'}:</strong> <RichText text={coach.correctAnswer.join('; ')} /></div> : null}
      {coach.feedback ? <div className="interview-feedback__text"><RichText text={coach.feedback} /></div> : null}
      {coach.explanation ? <div className="interview-feedback__text"><RichText text={coach.explanation} /></div> : null}
      {coach.stages?.length ? (
        <ol className="interview-feedback__stages">
          {coach.stages.map((stage, index) => (
            <li key={index} className={stage.correct ? 'is-passed' : 'is-failed'}><strong>{stage.correct ? 'Good choice' : `Better: ${stage.correctAnswer.join('; ')}`}.</strong> <RichText text={stage.explanation} /></li>
          ))}
        </ol>
      ) : null}
      {coach.guidance ? <p className="interview-feedback__purpose">{coach.guidance.purpose}</p> : null}
      {coach.keyPoints?.length && coach.keyPoints.every((point) => point.covered === undefined) ? (
        <div className="interview-feedback__criteria">
          <p><strong>What interviewers look for</strong></p>
          <ul>{coach.keyPoints.map((point, index) => <li key={point.id ?? index}>{point.point}</li>)}</ul>
        </div>
      ) : coach.keyPoints?.length ? (
        <ul className="interview-checks">
          {coach.keyPoints.map((point, index) => <li key={index} className={point.covered ? 'is-passed' : 'is-failed'}>{point.covered ? 'Mentioned' : 'Missing'}: {point.point}</li>)}
        </ul>
      ) : null}
      {coach.checks?.length ? (
        <ul className="interview-checks">
          {coach.checks.map((check, index) => <li key={index} className={check.passed ? 'is-passed' : 'is-failed'}>{check.passed ? 'Passes' : 'Fails'}: {check.label}</li>)}
        </ul>
      ) : null}
      {coach.misconceptions?.length ? (
        <div className="interview-feedback__misconceptions">
          {coach.misconceptions.map((entry, index) => <p key={index}><strong>Common misconception:</strong> {entry.statement.replace(/[.!?]?$/, '.')} {entry.correction}</p>)}
        </div>
      ) : null}
      {coach.guidance ? (
        <details className="interview-feedback__guidance">
          <summary>How to answer well</summary>
          <ul>{coach.guidance.recommendations.map((entry, index) => <li key={index}>{entry}</li>)}</ul>
          {coach.guidance.mistakes.length ? (
            <>
              <p><strong>Common mistakes</strong></p>
              <ul>{coach.guidance.mistakes.map((entry, index) => <li key={index}>{entry}</li>)}</ul>
            </>
          ) : null}
        </details>
      ) : null}
      {coach.modelAnswer ? <details className="interview-feedback__model" open={!compact}><summary>Stronger answer</summary><div className="interview-feedback__text"><RichText text={coach.modelAnswer} /></div>
        {coach.guidance?.examples.map((example, index) => <p key={index}><strong>{example.label}:</strong> {example.answer}</p>)}
      </details> : null}
      {coach.guidance?.followUpQuestions.length ? (
        <p className="interview-feedback__followups"><strong>Practise next:</strong> {coach.guidance.followUpQuestions.join(' ')}</p>
      ) : null}
      {coach.learnHref ? <p><Link to={coach.learnHref}>Practise this challenge in Learn</Link>, with the full hint ladder.</p> : null}
    </section>
  )
}
