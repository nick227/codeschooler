# Knowledge editorial standard

## Purpose

Knowledge teaches software engineering. The reader should understand the concept,
why it matters, and how to use it. Write for the intended learner, not for an
engineer who already knows the answer. Keep the interface quiet; do not compress
the instruction to achieve visual minimalism.

## Voice and cadence

- Use direct, literal, technically precise language. Prefer active voice and
  concrete subjects. Explain one idea per paragraph.
- Define technical vocabulary where it first becomes useful. Do not replace
  useful technical terms with euphemisms or explain one unfamiliar term with
  another unexplained term.
- Remove quips, slogans, metaphors that obscure behavior, rhetorical filler,
  and conversational padding. Avoid "obviously", "simply", "just" and
  "the trick is" when they add no information. Keep meaningful qualifiers.
- Aim for clear sentences, often 12–20 words; this is guidance, not a quota.
  Split independent clauses. Keep related conditions together when necessary.
- Use consistent terminology, meaningful variable names and complete sentences.
  Read the lesson aloud to check flow and narration.

## Instructional sequence

Use a natural progression, not six compulsory headings:

1. Define the concept in familiar language.
2. Establish the problem it solves and why the reader needs it.
3. Demonstrate the simplest meaningful example.
4. Explain execution, important values, and why the result follows.
5. Extend to a practical use, limitation, or common mistake where relevant.
6. Reinforce the material with aligned questions and explanatory feedback.

A simple concept may need only a short explanation. A difficult concept needs
enough steps to build the reader's understanding. Do not add boilerplate,
repeated definitions, generic use-case lists, mandatory summaries or artificial
examples to fill a template.

## Examples and readability

Use one to three examples when useful, with explicit intermediate steps before
a compact implementation. Show input, relevant state and output. Explain each
important operation, not merely the final result. For algorithms show iteration
or state changes; for async code show execution order; for data transformations
show representative input and output rows. Use the existing visual block types
where they explain more clearly than prose. No decorative images.

Typical prose lengths, not targets or minimums: beginner 250–500 words,
intermediate 350–700, advanced 450–1,000. Shorter is fine when sufficient.
Split when the lesson teaches a separate concept, not because a counter is
exceeded. Multiple sections, visuals and worked examples are allowed. Avoid authoring unused hero fields. Separate misconception and takeaway fields
remain structurally rejected because the current lesson page does not render them.
Teach mistakes in visible reading blocks.

| Avoid | Prefer |
| --- | --- |
| The function closes over its environment. | The function retains access to variables in its surrounding scope. |
| Abstract when the need is real. | Introduce an abstraction when it solves an identifiable problem in your code. |
| Avoid a pile of flags. | Use one state property when the statuses are mutually exclusive. |
| The window shrinks while valid. | Move the left boundary forward while the remaining elements satisfy the condition. |

## Questions and technical accuracy

Explain why an answer is correct and why a plausible alternative is wrong.
Do not rely on trick wording, unexplained problem names, or feedback that merely
repeats the answer. Check each question against the lesson and its explicit
prerequisites. Preserve stable IDs, skills and evidence sequences. Follow
AUTHORING.md revision rules for meaning changes. Qualify design recommendations
with context, limitations and alternatives. Verify code output using the
behavioral gate where supported; inspect examples that the runtime cannot run.

## Editorial acceptance checklist

A reviewer must confirm each criterion with evidence from the lesson:

- Clarity: the intended learner can follow the explanation.
- Accuracy: claims, code, outputs and diagrams agree.
- Progression: concepts build on prior knowledge without hidden prerequisites.
- Terminology: unfamiliar words are defined in context.
- Purpose: the reader knows why the concept matters.
- Examples: readable, relevant, and technically valid.
- Reasoning: the walkthrough explains how and why.
- Economy: no unnecessary wording or repeated instruction.
- Consistency: the voice and cadence match the approved reference lessons.
- Reinforcement: questions and feedback teach what was covered.

Rate each 1–5 if helpful; require at least 4 in every area before accepting a
rewrite. Automated warnings are evidence for review, not an editorial score.

## Validation policy

The structural validator continues to require valid lesson placement, skills,
question references, option-specific feedback, explanatory prose and valid
assets. Behavioral, question-quality and coverage checks remain in place.
Former module-size errors are removed; guards against unrendered misconception and takeaway content remain. The pedagogical gate emits non-blocking
readability warnings for unusually long sentences (>35 words), paragraphs
(>130 words), selected filler phrases, prose above the typical upper length
for the difficulty, and examples longer than 40 lines. Inline/fenced code is
excluded from prose heuristics. These signals are deliberately conservative
and cannot measure comprehension. Never add words or split good instruction
just to silence a warning.

## Roadmap

Editorial roadmap MR identifiers are not GitHub PR numbers.

1. Editorial standard and validation (this change).
2. Twelve reference lessons: variables, scope/closures, reduce, classes,
   promises/await, event loop, DOM delegation, sliding windows, DP state,
   generics, dependencies and SQL join pitfalls. Approve voice before scaling.
3. Foundations; 4. Collections and modern JS; 5. Classes; 6. Async;
   7. DOM/browser; 8. Algorithms/data structures; 9. TypeScript;
   10. Architecture; 11. Backend/HTTP/SQL; 12. Testing/debugging/practices;
   13. Question alignment; 14. Final editorial and technical review.

Coordinate the classes rewrite with the open class curriculum initiative.
Do not duplicate or overwrite other agents' work. Each subject MR inventories
the current files, reads the questions and lesson text, and reports what was
changed and verified. No UI redesign or mass lesson rewrite in MR 1.
