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
  'renders',
] as const

export type ChallengeCheckType = (typeof CHALLENGE_CHECK_TYPES)[number]

// renders (React, docs/40): mount a component, act like a user, and check
// what is on the page. Elements are found by exactly one of role (optionally
// with an accessible name), label, exact text or CSS selector.
export const RENDERS_ROLES = [
  'button', 'link', 'textbox', 'searchbox', 'spinbutton', 'checkbox', 'radio', 'combobox', 'heading', 'listitem',
  'list', 'img', 'form', 'paragraph', 'row', 'cell', 'columnheader', 'table', 'dialog', 'navigation',
] as const
const TargetFields = {
  role: z.enum(RENDERS_ROLES).optional(),
  name: z.string().optional(),
  label: z.string().min(1).optional(),
  text: z.string().optional(),
  selector: z.string().min(1).max(200).optional(),
}
type TargetShape = { role?: string; name?: string; label?: string; text?: string; selector?: string }
const isOneTarget = (target: TargetShape) =>
  [target.role, target.label, target.text, target.selector].filter((field) => field !== undefined).length === 1 &&
  (target.name === undefined || target.role !== undefined)
const TARGET_RULE = { message: 'use exactly one of role, label, text or selector; name only with role' }
const target = <T extends z.ZodRawShape>(extra: T) => z.object({ ...TargetFields, ...extra }).strict().refine(isOneTarget, TARGET_RULE)
const RendersAssertionSchema = z.union([
  z.object({ hasText: target({ equals: z.string().optional(), contains: z.string().optional() }).refine((value) => (value.equals === undefined) !== (value.contains === undefined), { message: 'use equals or contains' }) }).strict(),
  z.object({ count: target({ equals: z.number().int().min(0) }) }).strict(),
  z.object({ hasValue: target({ equals: z.string() }) }).strict(),
  z.object({ isChecked: target({ equals: z.boolean() }) }).strict(),
  z.object({ isDisabled: target({ equals: z.boolean() }) }).strict(),
  z.object({ hasAttribute: target({ attribute: z.string().min(1), equals: z.union([z.string(), z.null()]) }) }).strict(),
  z.object({ absent: target({}) }).strict(),
  z.object({ called: z.object({ spy: JavaScriptIdentifierSchema, times: z.number().int().min(0).optional(), calls: z.array(ArgsSchema).optional() }).strict().refine((value) => value.times !== undefined || value.calls !== undefined, { message: 'use times or calls' }) }).strict(),
  z.object({ activeTimers: z.number().int().min(0) }).strict(),
])
const RendersStepSchema = z.union([
  z.object({ click: target({}) }).strict(),
  z.object({ type: target({ value: z.string() }) }).strict(),
  z.object({ select: target({ value: z.string() }) }).strict(),
  z.object({ submit: target({}) }).strict(),
  z.object({ wait: z.number().int().min(0).max(60_000) }).strict(),
  z.object({ rerender: z.object({ props: z.record(ValueSchema) }).strict() }).strict(),
  z.object({ unmount: z.literal(true) }).strict(),
  z.object({ expect: z.array(RendersAssertionSchema).min(1).max(20) }).strict(),
])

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
  // renders: props may hold { $spy: name } to pass a callback whose calls are recorded.
  z.object({
    type: z.literal('renders'),
    label: LabelSchema,
    component: JavaScriptIdentifierSchema,
    props: z.record(ValueSchema).optional(),
    steps: z.array(RendersStepSchema).max(30).optional(),
    expect: z.array(RendersAssertionSchema).min(1).max(20),
  }).strict(),
])

export type ChallengeCheck = z.infer<typeof ChallengeCheckSchema>
