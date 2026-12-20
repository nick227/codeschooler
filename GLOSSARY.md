# Code Trainer

Editor-first coding education: learners solve **Challenges** through **Execution**, **Judgment**, and **Submission**.

## Learning content

**Challenge**:
A single learner activity with instruction, starter source, **Checks**, **Runtime**, and rewards.
_Avoid_: exercise, problem (except Interview problem as a catalog wrapper), task

**Check**:
A declarative requirement on a **Challenge** that **Judgment** evaluates against an **Execution** result.
_Avoid_: test, assertion, unit test

**Runtime**:
The authored sandbox needs of a **Challenge**: environment (`worker` | `dom`), limits, and capabilities.
_Avoid_: engine, sandbox config

**Learner-safe Challenge**:
The public projection of a **Challenge** after removing the answer ladder and authoring fixtures.
_Avoid_: PublicChallenge (implementation type name), DTO

## Assessment path

**Execution**:
Running learner source in an isolated host and capturing logs, probes, and errors. Hosts differ (Worker, DOM iframe, QuickJS); **Execution** does not decide pass/fail.
_Avoid_: Run (UI label), evaluate, judge

**Judgment**:
Deciding whether each **Check** passed given an **Execution** result. One implementation; shared across browser and server.
_Avoid_: Check (UI label), evaluation, grading logic

**Submission**:
Recording an authenticated attempt and updating progress, XP, mastery, and evidence from authoritative **Judgment**.
_Avoid_: Submit (UI label), Progress (the server ledger module), attempt lifecycle (client orchestration)

**Attempt**:
One learner's try at a **Challenge**, recorded for authoritative **Judgment** and progress accounting.
_Avoid_: Community solution

**Attempt lifecycle**:
Client orchestration of fresh **Execution**, local **Judgment**, eligibility, and **Submission** calls. Does not own accounting rules.
_Avoid_: Progress service (client), workspace controller (React adapter)

## Community

**Community entry**:
A learner contribution managed in Community; it may be a **Community solution** or a **Community post**, and may be published or unpublished.
_Avoid_: Attempt, draft

**Community solution**:
A snapshot of source files for a **Challenge** or Project that has passed server-authoritative **Judgment**.
_Avoid_: Attempt, draft, reference solution

**Community post**:
A titled note shared directly in Community, separate from a **Community solution**.
_Avoid_: submission

**Community comment**:
A learner's reply attached to a **Community entry**.
_Avoid_: post

## UI labels (not domain synonyms)

Workspace actions keep their existing labels (**Run**, **Submit**, **Next**). Those labels map to **Execution** / **Judgment**+**Submission** / navigation; they are not additional domain actions and do not authorize new visible controls.
