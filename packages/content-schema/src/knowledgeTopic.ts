import { z } from 'zod'
import { CodeSnippetSchema } from './code'

/**
 * A Knowledge topic: one subject taught on one page, like a chapter of an
 * interactive textbook. It owns no questions of its own; it references
 * Knowledge questions by id, so question ids, revisions, evidence and
 * completion rules stay exactly as they are (docs/33).
 */

/**
 * Colour roles a figure may use. Each has one meaning across Knowledge: the
 * status-class tones follow the 1xx–5xx classes, and concept marks the idea a
 * figure is about.
 */
export const FigureToneSchema = z.enum(['neutral', 'concept', 'info', 'success', 'redirect', 'client-error', 'server-error'])
export type FigureTone = z.infer<typeof FigureToneSchema>

const text = z.string().min(1)

/** A string split into labelled parts, such as a URL or a status line. */
const AnatomyFigureSchema = z.object({
  kind: z.literal('anatomy'),
  caption: text,
  segments: z.array(z.object({
    text: text,
    label: z.string().min(1).optional(),
    note: z.string().min(1).optional(),
    tone: FigureToneSchema.default('neutral'),
  }).strict()).min(2),
}).strict()

/** A program or message with notes pinned to particular lines. */
const AnnotatedCodeFigureSchema = z.object({
  kind: z.literal('annotated-code'),
  caption: text,
  language: z.string().min(1),
  lines: z.array(z.object({
    text: z.string(),
    note: z.string().min(1).optional(),
    tone: FigureToneSchema.default('neutral'),
  }).strict()).min(2),
}).strict()

/** A range divided into named bands, such as the status-code classes. */
const BandsFigureSchema = z.object({
  kind: z.literal('bands'),
  caption: text,
  bands: z.array(z.object({
    label: text,
    title: text,
    description: text,
    examples: z.array(text).default([]),
    tone: FigureToneSchema.default('neutral'),
  }).strict()).min(2),
}).strict()

/** A comparison table. A cell of "yes" or "no" is drawn as a mark. */
const TableFigureSchema = z.object({
  kind: z.literal('table'),
  caption: text,
  columns: z.array(text).min(2),
  rows: z.array(z.array(z.string())).min(2),
}).strict()

export const KnowledgeFigureSchema = z.discriminatedUnion('kind', [
  AnatomyFigureSchema, AnnotatedCodeFigureSchema, BandsFigureSchema, TableFigureSchema,
])
export type KnowledgeFigure = z.infer<typeof KnowledgeFigureSchema>

export const KnowledgeExampleSchema = z.object({
  title: text,
  code: CodeSnippetSchema,
  /** What the program logs; the behavioral gate runs the code and compares. */
  output: z.string().min(1).optional(),
  walkthrough: text,
}).strict()
export type KnowledgeExample = z.infer<typeof KnowledgeExampleSchema>

export const KnowledgeTermSchema = z.object({ term: text, definition: text }).strict()

export const KnowledgeTopicSectionSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: text,
  /** Paragraphs separated by blank lines; inline `code` is allowed. */
  body: text,
  terms: z.array(KnowledgeTermSchema).default([]),
  figure: KnowledgeFigureSchema.optional(),
  example: KnowledgeExampleSchema.optional(),
  /** A question id, shown as "Check yourself" after the section. */
  check: z.string().min(1).optional(),
}).strict()
export type KnowledgeTopicSection = z.infer<typeof KnowledgeTopicSectionSchema>

export const KnowledgeMisconceptionSchema = z.object({
  belief: text,
  reality: text,
  fix: text,
  code: CodeSnippetSchema.optional(),
}).strict()

export const KnowledgeTopicSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  revision: z.number().int().positive(),
  /** An allowlisted category id; the catalog groups topics by it. */
  category: text,
  /** Position within the category; recommended reading order. */
  order: z.number().int().positive(),
  title: text,
  summary: text,
  /** Recommended earlier topics. Never enforced. */
  prerequisites: z.array(z.string().min(1)).default([]),
  skills: z.array(z.string().min(1)).min(1),
  sections: z.array(KnowledgeTopicSectionSchema).min(3),
  misconceptions: z.array(KnowledgeMisconceptionSchema).min(2),
  takeaways: z.array(text).min(2),
  /** Every question the topic teaches with: inline checks plus the practice set. */
  questions: z.array(z.string().min(1)).min(3),
  related: z.object({
    learn: z.array(z.string().min(1)).default([]),
    projects: z.array(z.string().min(1)).default([]),
  }).strict().default({ learn: [], projects: [] }),
}).strict()
export type KnowledgeTopic = z.infer<typeof KnowledgeTopicSchema>
