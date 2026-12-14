# Knowledge content audit (MR2, 2026-12-14)

Scope: all 55 Knowledge quiz sets and 215 questions in
`content/knowledge/javascript/`. Question ids are unchanged. Authoring rules
that came out of the audit are in `AUTHORING.md` (*Knowledge question
quality*). The gate enforces them through `learning-engine/src/knowledgeFindings.ts`,
the strict option schema, and the predict-output run in the behavioral gate.

## What was wrong

| Finding | Extent | Fix |
|---|---|---|
| "Match each status code to its class" offered True / False | The quiz page rendered only radio options, so every non-choice type fell back to True / False | MR1: the shared `ChoiceQuestion` renders every schema type, including matching and ordering |
| Option labels cut off by an unquoted comma in a YAML flow mapping ("Choose a letter", "Finds mid", "1 + min(delete", "The origin is never at (0") | 20 options in 20 questions. In `mwd-rotate-003` the truncated answer ("Transpose") was wrong | Labels restored and quoted; `QuestionOptionSchema` is strict, so a stray key fails validation |
| Correct option listed first | 132 of 134 single-answer choice questions | Position varies (now 48 / 45 / 41 across positions 1–3); gate rule per set and catalog-wide |
| True-false answers almost always "true" | 76 of 80 | 22 statements rewritten as plausible misconceptions (54 true / 26 false); gate rule ≥ 25% each |
| Filler distractors ("Style a webpage with CSS", "The answer is random each run", "Heap sort correctness") | Most choice questions | Distractors rewritten as real mistakes (off-by-one, `==` vs `===`, `for...in` vs `for...of`, greedy counterexamples) |
| Correct option conspicuously longer than the rest | 32 questions | Answers shortened or distractors made as specific; gate rule |
| Explanations that restate the answer in one clause | 194 of 215 had 12 words or fewer | Every explanation now gives the mechanism, why the tempting option fails, and a consequence or example; gate rule (≥ 15 words, ≥ 8 words beyond the answer) |
| Duplicates | Same index question in two sets; "safe HTTP read" in two sets; 404 classification duplicated the matching question; two near-identical sum loops and two "no return" questions | Each duplicate replaced with a question about a related misconception (out-of-range index, PUT idempotency, 401 vs 403, `i < 3` off-by-one, block-body arrow without `return`, shadowed variables) |
| Recall instead of understanding | Many definition questions ("What is a callback?", "What does `break` do?") | Rewritten around short programs and scenarios (`handleClick()` passed by mistake, `innerHTML` with user input, `"10" > "9"`, `for...in` over an array) |
| Program written into the prompt | 5 predict-output questions | Moved to `code`; every predict-output question must carry `code` |
| Answers never executed | 0 of 14 predict-output answers checked | All 21 predict-output answers (7 code questions were converted from multiple-choice) are run and compared with their marked option, and no distractor may equal the real output |

Technical inaccuracies corrected along the way: the truncated rotation
answer above; "Faster asymptotically" with its qualifier lost; `reduce`
described without its empty-array caveat; Dijkstra's distractor implying it
handles negative weights; `Promise.all` vs `allSettled`.

## Progress and revisions

- Wording, explanation, distractor and option-order changes keep a question's
  `revision`, so existing completion stands.
- 47 questions changed their expected answer or were replaced. Each moved to
  revision 2, and the 32 quiz sets containing one moved to revision 2.
- A set now counts as complete only when every question has a correct,
  verified answer at its current revision (`KnowledgeService.listCompletedQuizSetIds`,
  which reads `LearningEvidence.contentRevision`). Learners who completed a
  set before a question changed see it as not complete until they answer the
  revised question. Mastery scores are not reduced.
- No schema change was needed: each graded answer already writes evidence
  with the question revision.
- Interview items carry the new revisions; saved sessions keep their
  recorded `itemRevision`.

## Not in scope

The structure of Knowledge itself (topics that teach before they test) is MR3,
proposed separately for review.
