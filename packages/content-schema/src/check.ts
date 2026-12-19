import { z } from 'zod'

// Check names are compiled into evaluator-owned JavaScript probe expressions.
// Restrict them to plain identifiers so authored content cannot alter a probe.
const JavaScriptIdentifierSchema = z
  .string()
  .regex(/^[A-Za-z_$][\w$]*$/, 'must be a JavaScript identifier')

// Value types allowed in evaluator `value` fields (primitives, arrays, objects).
const PrimitiveValue = z.union([z.string(), z.number(), z.boolean(), z.null()])
let ValueSchema: z.ZodTypeAny
ValueSchema = z.union([
  PrimitiveValue,
  z.array(z.lazy((): z.ZodTypeAny => ValueSchema)),
  z.record(z.lazy((): z.ZodTypeAny => ValueSchema)),
])

const ArgsSchema = z.array(ValueSchema)
// Optional learner-facing checklist label (e.g. "Typing a bill updates the receipt").
const LabelSchema = z.string().min(1).max(90).optional()
// Evaluator registry: curriculum declares checks, software implements them.
// docs/12-evaluation-language-platform.md. Only the check types actually
// implemented by packages/evaluators are modeled here — extend both together.
/** Keep OpenAPI ChallengeCheck.type enum in lockstep with this list. */
export const CHALLENGE_CHECK_TYPES = [
  'variableExists',
  'variableEquals',
  'outputEquals',
  'outputContains',
  'functionExists',
  'functionReturns',
  'arrayEquals',
  'objectEquals',
  'typeCheck',
] as const

export type ChallengeCheckType = (typeof CHALLENGE_CHECK_TYPES)[number]

export const ChallengeCheckSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('variableExists'), label: LabelSchema, name: JavaScriptIdentifierSchema }).strict(),
  // variableEquals: only primitives (string/number/boolean/null)
  z.object({ type: z.literal('variableEquals'), label: LabelSchema, name: JavaScriptIdentifierSchema, value: PrimitiveValue }).strict(),
  // outputEquals: textual output comparison
  z.object({ type: z.literal('outputEquals'), label: LabelSchema, value: z.string() }).strict(),
  z.object({ type: z.literal('outputContains'), label: LabelSchema, value: z.string() }).strict(),
  z.object({ type: z.literal('functionExists'), label: LabelSchema, name: JavaScriptIdentifierSchema }).strict(),
  // functionReturns: allow JSON-like return values (primitives, arrays, objects)
  z.object({ type: z.literal('functionReturns'), label: LabelSchema, name: JavaScriptIdentifierSchema, args: ArgsSchema.optional(), value: ValueSchema }).strict(),
  // structural comparators
  z.object({ type: z.literal('arrayEquals'), label: LabelSchema, name: JavaScriptIdentifierSchema, value: z.array(ValueSchema) }).strict(),
  z.object({ type: z.literal('objectEquals'), label: LabelSchema, name: JavaScriptIdentifierSchema, value: z.record(ValueSchema) }).strict(),
  // typeCheck (TypeScript only): the code has no type errors. typeTests is
  // TypeScript appended for checking only and never run; a line marked
  // `// @ts-expect-error` must fail to type-check (docs/39).
  z.object({ type: z.literal('typeCheck'), label: LabelSchema, typeTests: z.string().min(1).max(4000).optional() }).strict(),
])

export type ChallengeCheck = z.infer<typeof ChallengeCheckSchema>
