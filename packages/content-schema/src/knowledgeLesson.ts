import { z } from 'zod'
import { CodeSnippetSchema } from './code'

/**
 * Knowledge is a library: Subject → Topic → Lesson → Section → blocks
 * (docs/33). Subjects reuse the curriculum categories; topics and lesson
 * order live in content/knowledge/subjects.yaml; each lesson is one page,
 * written to be read without answering anything. Questions stay in quiz-set
 * files and are referenced by id, so their ids, revisions, evidence and
 * completion rules are unchanged.
 */

const text = z.string().min(1)
const slug = z.string().regex(/^[a-z0-9-]+$/)

/**
 * Colour roles. Each has one meaning across Knowledge: the status-class tones
 * follow 1xx–5xx, concept marks the idea a visual is about.
 */
export const FigureToneSchema = z.enum(['neutral', 'concept', 'info', 'success', 'redirect', 'client-error', 'server-error'])
export type FigureTone = z.infer<typeof FigureToneSchema>

// ---------- Reading blocks ----------

/** Paragraphs separated by blank lines; `inline code` is allowed. */
const ProseBlock = z.object({ kind: z.literal('prose'), text }).strict()
/** A subheading inside a section. */
const HeadingBlock = z.object({ kind: z.literal('heading'), text }).strict()
const TermsBlock = z.object({
  kind: z.literal('terms'),
  items: z.array(z.object({ term: text, definition: text }).strict()).min(1),
}).strict()
/** A distinction worth stopping on, a practical tip, or a warning about a costly mistake. */
const CalloutBlock = z.object({
  kind: z.literal('callout'),
  tone: z.enum(['distinction', 'tip', 'warning']),
  title: text,
  text,
}).strict()
/** Two or more approaches side by side. */
const ComparisonBlock = z.object({
  kind: z.literal('comparison'),
  caption: text.optional(),
  items: z.array(z.object({
    title: text,
    tone: FigureToneSchema.default('neutral'),
    summary: text,
    points: z.array(text).min(1),
  }).strict()).min(2).max(4),
}).strict()
const ExampleBlock = z.object({
  kind: z.literal('example'),
  title: text,
  code: CodeSnippetSchema,
  /** What the program logs; the behavioral gate runs the code and compares. */
  output: text.optional(),
  walkthrough: text,
}).strict()
/** A question asked right here, because it helps at this point in the reading. */
const CheckBlock = z.object({ kind: z.literal('check'), question: text }).strict()

// ---------- Visual blocks (deterministic, rendered from data) ----------

/** A string split into labelled parts, such as a URL or a status line. */
const AnatomyBlock = z.object({
  kind: z.literal('anatomy'),
  caption: text.optional(),
  segments: z.array(z.object({
    text,
    label: text.optional(),
    note: text.optional(),
    tone: FigureToneSchema.default('neutral'),
  }).strict()).min(2),
}).strict()
/** A program or message with notes pinned to particular lines. */
const AnnotatedCodeBlock = z.object({
  kind: z.literal('annotated-code'),
  caption: text.optional(),
  language: text,
  lines: z.array(z.object({ text: z.string(), note: text.optional(), tone: FigureToneSchema.default('neutral') }).strict()).min(2),
}).strict()
/** A range divided into named bands, such as the status-code classes. */
const BandsBlock = z.object({
  kind: z.literal('bands'),
  caption: text.optional(),
  bands: z.array(z.object({
    label: text, title: text, description: text, examples: z.array(text).default([]), tone: FigureToneSchema.default('neutral'),
  }).strict()).min(2),
}).strict()
/** A reference table. A cell of "yes" or "no" is drawn as a mark. */
const TableBlock = z.object({
  kind: z.literal('table'),
  caption: text.optional(),
  columns: z.array(text).min(2),
  rows: z.array(z.array(z.string())).min(2),
}).strict()
/**
 * Messages between participants over time, drawn as a sequence diagram the
 * reader can step through. A lost message is drawn as one that never arrives.
 */
const SequenceBlock = z.object({
  kind: z.literal('sequence'),
  caption: text.optional(),
  participants: z.array(z.object({ id: slug, label: text }).strict()).min(2).max(4),
  steps: z.array(z.object({
    from: slug,
    to: slug,
    label: text,
    note: text.optional(),
    tone: FigureToneSchema.default('neutral'),
    lost: z.boolean().default(false),
  }).strict()).min(2),
}).strict()
/** A small bar chart drawn from authored values; `summary` is its text alternative. */
const ChartBlock = z.object({
  kind: z.literal('chart'),
  caption: text.optional(),
  summary: text,
  valueLabel: text,
  unit: z.string().default(''),
  bars: z.array(z.object({ label: text, value: z.number().nonnegative(), tone: FigureToneSchema.default('concept') }).strict()).min(2).max(12),
}).strict()
/** A registered image asset (content/knowledge/assets/assets.yaml). */
const ImageBlock = z.object({
  kind: z.literal('image'),
  asset: slug,
  /** Overrides the asset's default caption for this lesson. */
  caption: text.optional(),
}).strict()

export const KnowledgeBlockSchema = z.discriminatedUnion('kind', [
  ProseBlock, HeadingBlock, TermsBlock, CalloutBlock, ComparisonBlock, ExampleBlock, CheckBlock,
  AnatomyBlock, AnnotatedCodeBlock, BandsBlock, TableBlock, SequenceBlock, ChartBlock, ImageBlock,
])
export type KnowledgeBlock = z.infer<typeof KnowledgeBlockSchema>

export const KnowledgeSectionSchema = z.object({
  id: slug,
  title: text,
  blocks: z.array(KnowledgeBlockSchema).min(1),
}).strict()
export type KnowledgeSection = z.infer<typeof KnowledgeSectionSchema>

export const KnowledgeMisconceptionSchema = z.object({
  belief: text,
  reality: text,
  fix: text,
  code: CodeSnippetSchema.optional(),
}).strict()

export const LessonStatusSchema = z.enum(["draft", "in-review", "published"])
export type LessonStatus = z.infer<typeof LessonStatusSchema>

export const KnowledgeLessonSchema = z.object({
  id: slug,
  revision: z.number().int().positive(),
  /** draft: hidden from readers. in-review and published: readable; in-review marks a lesson still being checked. */
  status: LessonStatusSchema,
  title: text,
  summary: text,
  /** What the reader will be able to do afterwards. */
  objectives: z.array(text).min(1),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  /** Technologies and standards the lesson covers, for discovery and search. */
  technologies: z.array(text).default([]),
  /** Canonical skills (content/skills.yaml) this lesson builds, shared with Learn, Projects and Interview. */
  skills: z.array(text).min(1),
  /** Recommended earlier lessons. Never enforced. */
  prerequisites: z.array(slug).default([]),
  /** A lead illustration shown under the title. */
  hero: slug.optional(),
  sections: z.array(KnowledgeSectionSchema).min(1),
  misconceptions: z.array(KnowledgeMisconceptionSchema).default([]),
  takeaways: z.array(text).default([]),
  /** Reinforcement questions after the reading, in order. Embedded checks are not repeated here. */
  reinforcement: z.array(text).default([]),
  related: z.object({
    learn: z.array(text).default([]),
    projects: z.array(text).default([]),
    /** Interview subject ids (content/interview/taxonomy.yaml). */
    interview: z.array(text).default([]),
    knowledge: z.array(slug).default([]),
  }).strict().default({ learn: [], projects: [], interview: [], knowledge: [] }),
}).strict()
export type KnowledgeLesson = z.infer<typeof KnowledgeLessonSchema>

/** Every question a lesson teaches with: embedded checks in reading order, then reinforcement. */
export function lessonQuestionIds(lesson: Pick<KnowledgeLesson, 'sections' | 'reinforcement'>): string[] {
  const embedded = lesson.sections.flatMap((section) => section.blocks.flatMap((block) => block.kind === 'check' ? [block.question] : []))
  return [...embedded, ...lesson.reinforcement]
}

// ---------- Library structure ----------

export const KnowledgeTopicSchema = z.object({
  id: slug,
  title: text,
  summary: text,
  /** Lesson ids in recommended reading order. */
  lessons: z.array(slug).min(1),
}).strict()
export type KnowledgeTopic = z.infer<typeof KnowledgeTopicSchema>

export const KnowledgeSubjectSchema = z.object({
  /** A curriculum category id (content/categories.yaml): one taxonomy for every learning area. */
  id: text,
  title: text,
  summary: text,
  topics: z.array(KnowledgeTopicSchema).min(1),
}).strict()
export type KnowledgeSubject = z.infer<typeof KnowledgeSubjectSchema>

export const KnowledgeLibrarySchema = z.object({ subjects: z.array(KnowledgeSubjectSchema).min(1) }).strict()
export type KnowledgeLibrary = z.infer<typeof KnowledgeLibrarySchema>

// ---------- Visual assets ----------

export const KnowledgeAssetSchema = z.object({
  id: slug,
  /** File name inside content/knowledge/assets/. */
  file: z.string().regex(/^[a-z0-9-]+\.(svg|png|webp|jpg)$/),
  kind: z.enum(['illustration', 'diagram', 'chart', 'photo']),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  /** What the image shows, for screen readers. Describe the information, not the decoration. */
  alt: text,
  caption: text,
  provenance: z.object({
    method: z.enum(['hand-authored-svg', 'generated', 'licensed', 'photographed']),
    author: text,
    /** The tool or model used, for generated work. */
    tool: text.optional(),
    source: z.string().url().optional(),
    created: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }).strict(),
  /** Credit a licence requires; shown under the image. Our own work needs none. */
  attribution: text.optional(),
  /**
   * Notes from curriculum QA on technical accuracy. A record, not a gate:
   * any lesson may show any registered asset.
   */
  review: z.object({
    status: z.enum(['unreviewed', 'approved', 'changes-requested']),
    reviewer: text.optional(),
    reviewedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    notes: text.optional(),
  }).strict(),
}).strict()
export type KnowledgeAsset = z.infer<typeof KnowledgeAssetSchema>
export const KnowledgeAssetRegistrySchema = z.object({ assets: z.array(KnowledgeAssetSchema) }).strict()
