import { Link } from 'react-router-dom'
import type { InterviewEvaluation } from '@code-trainer/sdk'
import { RichText } from './RichText'

const RESULT_LABEL = { correct: 'Correct', partial: 'Partly right', incorrect: 'Not quite', skipped: 'Skipped' } as const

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
        {evaluation.detail?.keyPointsTotal ? ` · ${evaluation.detail.keyPointsCovered ?? 0} of ${evaluation.detail.keyPointsTotal} key points mentioned` : ''}
      </p>
      {coach.correctAnswer?.length && evaluation.result !== 'correct' ? <p><strong>Answer:</strong> <RichText text={coach.correctAnswer.join('; ')} /></p> : null}
      {coach.explanation ? <p><RichText text={coach.explanation} /></p> : null}
      {coach.stages?.length ? (
        <ol className="interview-feedback__stages">
          {coach.stages.map((stage, index) => (
            <li key={index} className={stage.correct ? 'is-passed' : 'is-failed'}><strong>{stage.correct ? 'Good choice' : `Better: ${stage.correctAnswer.join('; ')}`}.</strong> <RichText text={stage.explanation} /></li>
          ))}
        </ol>
      ) : null}
      {coach.keyPoints?.length ? (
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
      {coach.modelAnswer ? <details className="interview-feedback__model" open={!compact}><summary>Stronger answer</summary><p>{coach.modelAnswer}</p></details> : null}
      {coach.learnHref ? <p><Link to={coach.learnHref}>Practise this challenge in Learn</Link>, with the full hint ladder.</p> : null}
    </section>
  )
}
