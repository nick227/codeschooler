import { z } from 'zod'
import { InterviewQuestionSchema } from './question'

// Interview V2 content (docs/25). Interviews are compositions of reusable bank
// items; Knowledge questions and Learn challenges are referenced, never copied.

export const SenioritySchema = z.enum(['junior', 'mid', 'senior', 'staff'])
export type Seniority = z.infer<typeof SenioritySchema>
export const InterviewLengthSchema = z.enum(['short', 'standard', 'long'])
export type InterviewLength = z.infer<typeof InterviewLengthSchema>
export const InterviewModeSchema = z.enum(['guided', 'mock'])
export type InterviewMode = z.infer<typeof InterviewModeSchema>
export const InterviewFormatSchema = z.enum(['choice', 'factual', 'coding', 'short-response', 'design'])
export type InterviewFormat = z.infer<typeof InterviewFormatSchema>
export const ChoiceKindSchema = z.enum(['concept', 'interpretation', 'code-review'])
export type ChoiceKind = z.infer<typeof ChoiceKindSchema>

const id = z.string().min(1)
const line = z.string().min(1)

export const ClarificationsSchema = z.object({
  clarify: line.optional(),
  example: line.optional(),
  constraints: line.optional(),
}).strict()
export type Clarifications = z.infer<typeof ClarificationsSchema>

export const CodeSnippetSchema = z.object({
  language: id,
  source: z.string().min(1),
}).strict()

/** An evaluation criterion of a discussion question (docs/27 §4). */
export const KeyPointSchema = z.object({
  /** Stable criterion id; AI findings refer to it. Required by the gate. */
  id: id.optional(),
  point: line,
  /** Legacy: lower-case terms that scored older sessions by keyword. */
  terms: z.array(z.string().min(2)).default([]),
}).strict()
export type KeyPoint = z.infer<typeof KeyPointSchema>

/** Reusable, authored coaching shown to every candidate in the review (docs/27 §4). */
export const CoachingSchema = z.object({
  purpose: line,
  recommendations: z.array(line).min(1),
  concepts: z.array(line).default([]),
  mistakes: z.array(line).default([]),
  followUpQuestions: z.array(line).default([]),
  examples: z.array(z.object({ label: line, answer: line }).strict()).default([]),
}).strict()
export type Coaching = z.infer<typeof CoachingSchema>

export const MisconceptionSchema = z.object({
  statement: line,
  correction: line,
}).strict()

/** Deterministic follow-up trigger on a structured result. */
export const FollowUpConditionSchema = z.union([
  z.enum(['correct', 'incorrect', 'partial', 'answered', 'passed', 'failed']),
  z.string().regex(/^selected:[\w-]+$/, 'use selected:<optionId>'),
])
export type FollowUpCondition = z.infer<typeof FollowUpConditionSchema>

const ItemTagsShape = {
  id,
  revision: z.number().int().positive().default(1),
  subjects: z.array(id).min(1),
  languages: z.array(id).default([]),
  technologies: z.array(id).default([]),
  seniority: z.array(SenioritySchema).min(1),
  estMinutes: z.number().positive().default(2),
  clarifications: ClarificationsSchema.default({}),
  hints: z.array(line).default([]),
  /** Retired items stay resolvable for saved interviews but are never planned again. */
  retired: z.boolean().default(false),
}

const ChoiceQuestionTypes = ['multiple-choice', 'multiple-select', 'predict-output', 'identify-bug', 'choose-better-implementation', 'true-false', 'ordering', 'matching'] as const

const ChoiceItemShape = {
  ...ItemTagsShape,
  format: z.literal('choice'),
  kind: ChoiceKindSchema.default('concept'),
  /** What the interviewer says. Defaults to the question prompt. */
  interviewer: line.optional(),
  code: CodeSnippetSchema.optional(),
  /** Inline question, or `ref: knowledge:<questionId>`. Exactly one. */
  question: InterviewQuestionSchema.optional(),
  ref: z.string().regex(/^knowledge:[\w.-]+$/).optional(),
}

const ShortResponseShape = {
  ...ItemTagsShape,
  format: z.literal('short-response'),
  interviewer: line,
  code: CodeSnippetSchema.optional(),
  keyPoints: z.array(KeyPointSchema).min(2),
  misconceptions: z.array(MisconceptionSchema).default([]),
  modelAnswer: line,
  coaching: CoachingSchema.optional(),
}

/**
 * Short factual answers (docs/27 §3.2). Matching is conservative and authored:
 * no fuzzy matching. Anything that matches neither `accepted` nor `incorrect`
 * is "unrecognized", which is never marked wrong.
 */
export const FactualMatchSchema = z.object({
  /** 'sensitive' for identifiers, keywords and code such as const, null or NaN. */
  case: z.enum(['insensitive', 'sensitive']).default('insensitive'),
  /** Strip one leading article (a, an, the). */
  articles: z.boolean().default(false),
  /** Exact lower-case lead-in phrases to strip, e.g. "it is", "the answer is". */
  wrappers: z.array(z.string().min(2).regex(/^[a-z' ]+$/, 'wrappers are lower-case words')).default([]),
  /** Compare numerically when both sides are numbers (201 = 201.0). */
  numeric: z.boolean().default(false),
}).strict()
export type FactualMatch = z.infer<typeof FactualMatchSchema>

export const FactualAnswerSchema = z.object({
  accepted: z.array(z.string().min(1).max(120)).min(1),
  incorrect: z.array(z.object({ value: z.string().min(1).max(120), feedback: line.optional() }).strict()).default([]),
  match: FactualMatchSchema.default({}),
}).strict()
export type FactualAnswer = z.infer<typeof FactualAnswerSchema>

const FactualShape = {
  ...ItemTagsShape,
  format: z.literal('factual'),
  interviewer: line,
  code: CodeSnippetSchema.optional(),
  answer: FactualAnswerSchema,
  explanation: line,
}

const CodingShape = {
  ...ItemTagsShape,
  format: z.literal('coding'),
  interviewer: line,
  ref: z.string().regex(/^learn:[\w.-]+$/),
}

export const DesignStageSchema = z.object({
  interviewer: line,
  question: InterviewQuestionSchema,
}).strict()

const DesignShape = {
  ...ItemTagsShape,
  format: z.literal('design'),
  interviewer: line,
  stages: z.array(DesignStageSchema).min(2),
  wrapUp: z.object({
    interviewer: line,
    keyPoints: z.array(KeyPointSchema).min(2),
    modelAnswer: line,
    coaching: CoachingSchema.optional(),
  }).strict(),
}

function choiceRefine(item: { question?: unknown; ref?: string }, ctx: z.RefinementCtx) {
  if (Boolean(item.question) === Boolean(item.ref)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['question'], message: 'a choice item needs exactly one of question or ref' })
  }
}

// Follow-up items are complete items without their own follow-ups (one level).
export const FollowUpItemSchema = z.discriminatedUnion('format', [
  z.object(ChoiceItemShape).strict(),
  z.object(FactualShape).strict(),
  z.object(ShortResponseShape).strict(),
  z.object(CodingShape).strict(),
]).superRefine((item, ctx) => { if (item.format === 'choice') choiceRefine(item, ctx) })
export type FollowUpItem = z.infer<typeof FollowUpItemSchema>

export const FollowUpSchema = z.object({
  when: FollowUpConditionSchema,
  /** Interviewer line introducing the follow-up. */
  line: line.optional(),
  item: FollowUpItemSchema,
}).strict()
export type FollowUp = z.infer<typeof FollowUpSchema>

const followUps = { followUps: z.array(FollowUpSchema).max(3).default([]) }

export const InterviewItemSchema = z.discriminatedUnion('format', [
  z.object({ ...ChoiceItemShape, ...followUps }).strict(),
  z.object({ ...FactualShape, ...followUps }).strict(),
  z.object({ ...ShortResponseShape, ...followUps }).strict(),
  z.object({ ...CodingShape, ...followUps }).strict(),
  z.object({ ...DesignShape, ...followUps }).strict(),
]).superRefine((item, ctx) => { if (item.format === 'choice') choiceRefine(item, ctx) })
export type InterviewItem = z.infer<typeof InterviewItemSchema>

export const ChoiceQuestionTypeSchema = z.enum(ChoiceQuestionTypes)

const IncludeTags = {
  subjects: z.array(id).min(1),
  languages: z.array(id).default(['javascript']),
  technologies: z.array(id).default([]),
  seniority: z.array(SenioritySchema).min(1),
  /** Question or challenge ids kept for saved interviews but never planned again (duplicates, off-topic). */
  retire: z.array(id).default([]),
}

/** Pull existing content into a bank by reference. */
export const BankIncludeSchema = z.discriminatedUnion('source', [
  z.object({
    source: z.literal('knowledge'),
    quizSets: z.array(id).min(1),
    kind: ChoiceKindSchema.optional(),
    ...IncludeTags,
  }).strict(),
  z.object({
    source: z.literal('learn'),
    challenges: z.array(id).optional(),
    /** LeetCode module filters. */
    patterns: z.array(id).optional(),
    difficulty: z.array(z.enum(['easy', 'medium', 'hard'])).optional(),
    estMinutes: z.number().positive().default(12),
    ...IncludeTags,
  }).strict(),
])
export type BankInclude = z.infer<typeof BankIncludeSchema>

export const InterviewBankSchema = z.object({
  id,
  title: line,
  items: z.array(InterviewItemSchema).default([]),
  includes: z.array(BankIncludeSchema).default([]),
}).strict()
export type InterviewBank = z.infer<typeof InterviewBankSchema>

// ── Taxonomy ────────────────────────────────────────────────────────────────

export const InterviewTaxonomySchema = z.object({
  roles: z.array(z.object({ id, title: line, summary: line }).strict()).min(1),
  languages: z.array(z.object({ id, title: line, executable: z.boolean() }).strict()).min(1),
  technologies: z.array(z.object({ id, title: line, languages: z.array(id).default([]) }).strict()).min(1),
  subjects: z.array(z.object({
    id,
    title: line,
    /** Curriculum categories (categories.yaml) this subject draws on. */
    categories: z.array(id).default([]),
    /** Learn sections and Knowledge sets recommended after a weak result. */
    learnSections: z.array(id).default([]),
    knowledgeSets: z.array(id).default([]),
  }).strict()).min(1),
}).strict()
export type InterviewTaxonomy = z.infer<typeof InterviewTaxonomySchema>

// ── Conversation defaults ───────────────────────────────────────────────────

const lines = z.array(line).min(1)
export const InterviewConversationSchema = z.object({
  acknowledgements: z.object({
    mock: lines,
    correct: lines,
    partial: lines,
    incorrect: lines,
    skipped: lines,
    /** Ungraded discussion answers (Guided mode); defaults to the mock lines. */
    answered: lines.optional(),
    /** Factual answers we couldn't match; defaults to the mock lines. */
    unrecognized: lines.optional(),
  }).strict(),
  clarifications: z.object({
    choice: ClarificationsSchema.required(),
    factual: ClarificationsSchema.required(),
    coding: ClarificationsSchema.required(),
    'short-response': ClarificationsSchema.required(),
    design: ClarificationsSchema.required(),
  }).strict(),
  repeatPrefix: line,
  noMoreHints: line,
  /**
   * Résumé-informed questions (docs/27 §8). The question text comes from the
   * candidate's stored analysis; everything here is authored and shared.
   */
  experience: z.object({
    sectionTitle: line,
    /** Opening line; {experience} is replaced with a documented résumé fact. */
    intro: line,
    introGeneric: line,
    keyPoints: z.array(KeyPointSchema).min(2),
    coaching: CoachingSchema,
    modelAnswer: line,
    hints: z.array(line).min(1),
    /** Shown in place of personalized text after the résumé is deleted. */
    removed: line,
  }).strict(),
  hintsOff: line,
  followUpDefault: line,
}).strict()
export type InterviewConversation = z.infer<typeof InterviewConversationSchema>

// ── Blueprints ──────────────────────────────────────────────────────────────

export const CollectionTypeSchema = z.enum(['role', 'language', 'technology', 'subject', 'custom'])
export type CollectionType = z.infer<typeof CollectionTypeSchema>

const perLength = z.object({ short: z.number().int().min(0), standard: z.number().int().min(0), long: z.number().int().min(0) }).strict()

export const BlueprintSectionSchema = z.object({
  id,
  title: line,
  /** Interviewer transition when the section starts. */
  intro: line.optional(),
  select: z.object({
    subjects: z.array(id).optional(),
    formats: z.array(InterviewFormatSchema).optional(),
    kinds: z.array(ChoiceKindSchema).optional(),
    languages: z.array(id).optional(),
    technologies: z.array(id).optional(),
  }).strict().default({}),
  count: perLength,
}).strict()
export type BlueprintSection = z.infer<typeof BlueprintSectionSchema>

export const InterviewBlueprintSchema = z.object({
  id,
  revision: z.number().int().positive(),
  title: line,
  summary: line,
  collection: z.object({ type: CollectionTypeSchema, id }).strict(),
  seniority: z.array(SenioritySchema).min(1),
  interviewer: z.object({ name: line, title: line }).strict(),
  intro: lines,
  outro: lines,
  /**
   * The languages and technologies this interview is about. Items tagged with
   * other languages or technologies are never planned; untagged
   * (language-independent) items are always eligible.
   */
  scope: z.object({ languages: z.array(id), technologies: z.array(id) }).strict(),
  /** Custom interviews let the candidate choose subjects from this list. */
  customSubjects: z.array(id).optional(),
  sections: z.array(BlueprintSectionSchema).min(1),
}).strict()
export type InterviewBlueprint = z.infer<typeof InterviewBlueprintSchema>

// ── Résumé consultation (docs/27 §6.4) ──────────────────────────────────────

/** Consultation topics, in the order the consultant walks them. */
export const CONSULTATION_TOPICS = ['experience', 'expertise', 'strengths', 'evidence', 'roles', 'preparation', 'compensation'] as const
export const ConsultationTopicIdSchema = z.enum(CONSULTATION_TOPICS)
export type ConsultationTopicId = z.infer<typeof ConsultationTopicIdSchema>

export const ConsultationContentSchema = z.object({
  consultant: z.object({ name: line, title: line }).strict(),
  intro: lines,
  /** Said when there is no AI analysis: the consultation still runs on authored questions. */
  generalIntro: lines,
  outro: lines,
  acknowledgements: z.array(line).min(1),
  topics: z.array(z.object({
    id: ConsultationTopicIdSchema,
    title: line,
    /** The consultant's opening line for the topic. */
    transition: line,
    /** Asked when the analysis has no personalized question for this topic. */
    question: line,
    /** Authored guidance shown after the candidate answers. Never generated. */
    guidance: z.array(line).min(1),
  }).strict()).min(1),
}).strict()
export type ConsultationContent = z.infer<typeof ConsultationContentSchema>
