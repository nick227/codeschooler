import { z } from 'zod'
import { CodeSnippetSchema } from './code'

const QuestionBaseShape = {
  id: z.string().min(1),
  revision: z.number().int().positive(),
  prompt: z.string().min(1),
  skills: z.array(z.string().min(1)).min(1),
  /** A program the prompt refers to, shown as a block (see code.ts). */
  code: CodeSnippetSchema.optional(),
}

/**
 * Strict, so a label truncated by an unquoted comma in a YAML flow mapping
 * (`{id: a, label: Finds mid, reverses}` leaves a stray `reverses` key) fails
 * validation instead of silently losing the rest of the label.
 */
export const QuestionOptionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
}).strict()

/**
 * Answer-specific teaching, revealed with the result: why this choice is right
 * or what it gets wrong. Keyed like a selection: option ids for choices,
 * 'true'/'false' for true-false, left ids (one note per row) for matching.
 * It lives inside `answer`, so learner-safe projections never carry it.
 */
const AnswerFeedbackSchema = z.record(z.string().min(1), z.string().min(1)).optional()

function questionVariants<Base extends z.ZodRawShape>(base: Base) {
  return [
    z.object({
      ...base,
      type: z.enum([
        'multiple-choice',
        'multiple-select',
        'predict-output',
        'identify-bug',
        'choose-better-implementation',
      ]),
      options: z.array(QuestionOptionSchema).min(2),
      answer: z.object({
        correctOptionIds: z.array(z.string().min(1)).min(1),
        explanation: z.string().min(1),
        feedback: AnswerFeedbackSchema,
      }),
    }),
    z.object({
      ...base,
      type: z.literal('true-false'),
      answer: z.object({ value: z.boolean(), explanation: z.string().min(1), feedback: AnswerFeedbackSchema }),
    }),
    z.object({
      ...base,
      type: z.literal('ordering'),
      items: z.array(QuestionOptionSchema).min(2),
      answer: z.object({ orderedItemIds: z.array(z.string().min(1)).min(2), explanation: z.string().min(1) }),
    }),
    z.object({
      ...base,
      type: z.literal('matching'),
      left: z.array(QuestionOptionSchema).min(2),
      right: z.array(QuestionOptionSchema).min(2),
      answer: z.object({
        pairs: z.array(z.object({ leftId: z.string().min(1), rightId: z.string().min(1) })).min(2),
        explanation: z.string().min(1),
        feedback: AnswerFeedbackSchema,
      }),
    }),
  ] as const
}

export const QuestionSchema = z.discriminatedUnion('type', [...questionVariants(QuestionBaseShape)])
/** Interview items carry their own id, revision and subjects; the question holds only prompt and answer. */
export const InterviewQuestionSchema = z.discriminatedUnion('type', [...questionVariants({ prompt: z.string().min(1) })])
export type InterviewQuestion = z.infer<typeof InterviewQuestionSchema>
export type Question = z.infer<typeof QuestionSchema>

export const QuizSetSchema = z.object({
  id: z.string().min(1),
  revision: z.number().int().positive(),
  category: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  mode: z.enum(['practice', 'checkpoint', 'interview-review']),
  purpose: z.enum(['knowledge', 'concept-check']),
  evidenceSequenceId: z.string().min(1).optional(),
  questions: z.array(QuestionSchema).min(1),
}).superRefine((quiz, context) => {
  if (quiz.purpose === 'concept-check' && !quiz.evidenceSequenceId) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['evidenceSequenceId'], message: 'concept checks require an evidence sequence' })
  }
})
export type QuizSet = z.infer<typeof QuizSetSchema>
