import type { Question, QuizSet } from '@code-trainer/content-schema'
import type { GateFinding } from './gateFindings'

/**
 * Structural quality rules for Knowledge questions. Each rule reads the shape
 * of the content (answer counts, option positions, prompt punctuation, word
 * counts, duplicates) rather than guessing meaning from keywords. Whether a
 * predict-output answer is right is checked by running its code in the
 * behavioral gate (packages/evaluators curriculum-fixtures test).
 */

const SINGLE_ANSWER_TYPES = new Set(['multiple-choice', 'predict-output', 'identify-bug', 'choose-better-implementation'])
const THREE_OPTION_TYPES = new Set(['multiple-choice', 'predict-output', 'identify-bug'])
export const MIN_EXPLANATION_WORDS = 15
/** An explanation must add this many distinct words beyond the correct answer's own wording. */
export const MIN_EXPLANATION_NEW_WORDS = 8
/** Catalog-wide, no single option position may hold more than this share of correct answers. */
export const MAX_ANSWER_POSITION_SHARE = 0.5
/** Catalog-wide, true and false must each be at least this share of true-false answers. */
export const MIN_TRUE_FALSE_SHARE = 0.25
/** A correct label this much longer than every distractor gives the answer away. */
export const MAX_ANSWER_LENGTH_RATIO = 1.75

type QuestionWithOptions = Extract<Question, { options: unknown }>

function words(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9]+/g) ?? []
}

function correctLabelText(question: Question): string {
  const answer = question.answer as Question['answer']
  if ('correctOptionIds' in answer && 'options' in question) {
    return question.options.filter((option) => answer.correctOptionIds.includes(option.id)).map((option) => option.label).join(' ')
  }
  if ('value' in answer) return question.prompt
  return ''
}

function questionKey(question: Question): string {
  const normalize = (text: string) => words(text).join(' ')
  const options = 'options' in question ? question.options.map((option) => normalize(option.label)).sort().join('|') : ''
  return [normalize(question.prompt), normalize(question.code?.source ?? ''), options].join('§')
}

function finding(quiz: QuizSet, itemId: string | undefined, requirement: string, action: string, detail?: string): GateFinding {
  return {
    concern: 'pedagogical',
    severity: 'error',
    file: `content/knowledge/ (${quiz.id})`,
    ...(itemId ? { itemId } : {}),
    requirement,
    action,
    ...(detail ? { detail } : {}),
  }
}

function questionFindings(quiz: QuizSet, question: Question): GateFinding[] {
  const found: GateFinding[] = []
  const answer = question.answer as Question['answer']

  if (SINGLE_ANSWER_TYPES.has(question.type) && 'correctOptionIds' in answer && answer.correctOptionIds.length !== 1) {
    found.push(finding(quiz, question.id, `A ${question.type} question has exactly one correct option`, 'Mark one option correct, or use type multiple-select', `${answer.correctOptionIds.length} marked correct`))
  }
  if (THREE_OPTION_TYPES.has(question.type) && 'options' in question && question.options.length < 3) {
    found.push(finding(quiz, question.id, `A ${question.type} question offers at least three options`, 'Add plausible distractors drawn from real misconceptions, or rewrite it as true-false'))
  }
  if (question.type === 'predict-output' && !question.code) {
    found.push(finding(quiz, question.id, 'A predict-output question carries its program in the code field', 'Move the program into code: { language, source } so the gate can run it'))
  }
  if (question.type === 'true-false' && question.prompt.trim().endsWith('?')) {
    found.push(finding(quiz, question.id, 'A true-false prompt is a statement to judge, not a question', 'Rewrite the prompt as a statement, or give the question options'))
  }
  if ('options' in question) {
    const labels = question.options.map((option) => option.label.toLowerCase().replace(/\s+/g, ' ').trim())
    if (new Set(labels).size !== labels.length) {
      found.push(finding(quiz, question.id, 'Option labels are distinct', 'Reword options that read the same'))
    }
    if ('correctOptionIds' in answer && answer.correctOptionIds.length === 1) {
      const correct = question.options.find((option) => option.id === answer.correctOptionIds[0])
      const longestDistractor = Math.max(...question.options.filter((option) => option !== correct).map((option) => option.label.length))
      if (correct && correct.label.length > 40 && correct.label.length > MAX_ANSWER_LENGTH_RATIO * longestDistractor) {
        found.push(finding(quiz, question.id, 'The correct option is not conspicuously longer than every distractor', 'Shorten the answer (move reasoning to the explanation) or make distractors as specific', `${correct.label.length} vs ${longestDistractor} characters`))
      }
    }
  }

  const explanation = words(answer.explanation)
  if (explanation.length < MIN_EXPLANATION_WORDS) {
    found.push(finding(quiz, question.id, `An explanation teaches why (at least ${MIN_EXPLANATION_WORDS} words)`, 'Explain why the answer holds and why the tempting alternative fails', `${explanation.length} words`))
  } else {
    const known = new Set(words(correctLabelText(question)))
    const added = new Set(explanation.filter((word) => !known.has(word)))
    if (added.size < MIN_EXPLANATION_NEW_WORDS) {
      found.push(finding(quiz, question.id, 'An explanation adds reasoning beyond restating the answer', 'Explain the mechanism, a consequence, or a counterexample', `${added.size} new words`))
    }
  }
  return found
}

function answerPosition(question: QuestionWithOptions): number {
  return question.options.findIndex((option) => option.id === question.answer.correctOptionIds[0])
}

function positionedQuestions(questions: Question[]): QuestionWithOptions[] {
  return questions.filter((question): question is QuestionWithOptions =>
    SINGLE_ANSWER_TYPES.has(question.type) && 'options' in question && question.options.length >= 3)
}

export function runKnowledgeQuestionGate(quizSets: QuizSet[]): GateFinding[] {
  const found: GateFinding[] = []
  const firstSeen = new Map<string, string>()

  for (const quiz of quizSets) {
    for (const question of quiz.questions) {
      found.push(...questionFindings(quiz, question))
      const key = questionKey(question)
      const earlier = firstSeen.get(key)
      if (earlier) found.push(finding(quiz, question.id, 'Questions are not repeated across Knowledge', `Rewrite it to test a different idea from ${earlier}`))
      else firstSeen.set(key, question.id)
    }

    const positioned = positionedQuestions(quiz.questions)
    if (positioned.length >= 3 && new Set(positioned.map(answerPosition)).size === 1) {
      found.push(finding(quiz, undefined, 'The correct option does not sit in the same position in every question of a set', 'Reorder options so position gives nothing away'))
    }
  }

  const allQuestions = quizSets.flatMap((quiz) => quiz.questions)
  const positioned = positionedQuestions(allQuestions)
  if (positioned.length >= 10) {
    const counts = new Map<number, number>()
    for (const question of positioned) counts.set(answerPosition(question), (counts.get(answerPosition(question)) ?? 0) + 1)
    const [position, count] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]!
    if (count / positioned.length > MAX_ANSWER_POSITION_SHARE) {
      found.push({
        concern: 'pedagogical', severity: 'error', file: 'content/knowledge/',
        requirement: `No option position holds more than ${MAX_ANSWER_POSITION_SHARE * 100}% of correct answers`,
        action: 'Vary where the correct option appears',
        detail: `position ${position + 1} holds ${count} of ${positioned.length}`,
      })
    }
  }

  const trueFalse = allQuestions.filter((question) => question.type === 'true-false')
  if (trueFalse.length >= 8) {
    const trueCount = trueFalse.filter((question) => 'value' in question.answer && question.answer.value).length
    const minority = Math.min(trueCount, trueFalse.length - trueCount)
    if (minority / trueFalse.length < MIN_TRUE_FALSE_SHARE) {
      found.push({
        concern: 'pedagogical', severity: 'error', file: 'content/knowledge/',
        requirement: `True and false each make up at least ${MIN_TRUE_FALSE_SHARE * 100}% of true-false answers`,
        action: 'Rewrite some statements as plausible misconceptions so "true" is not a safe guess',
        detail: `${trueCount} true of ${trueFalse.length}`,
      })
    }
  }
  return found
}
