# 12 - Evaluation & Language Platform

## Evaluation principle
The product should determine whether the learner accomplished the goal, not whether their text matches a reference answer.

## Evaluator registry
Curriculum declares checks; software implements them.

Initial evaluator types:
- source parses
- output equals / contains
- variable exists
- variable equals
- function exists
- function returns expected value
- passes test suite
- AST node exists
- AST pattern restriction where specifically taught
- complexity/performance threshold for selected interview tasks

Future evaluators:
- DOM state
- browser event behavior
- HTTP/API interactions
- SQL results
- filesystem/project checks

## Language adapter
```ts
interface LanguageAdapter {
  parse(source: string): ParseResult
  execute(source: string, input?: unknown): ExecutionResult
  diagnose(source: string): Diagnostic[]
  format(source: string): string
  inspect?(execution: ExecutionResult): RuntimeInspection
}
```

Initial implementation: `JavaScriptAdapter`.

TypeScript (`packages/language-typescript`, docs/39) compiles to JavaScript and then reuses the JavaScript hosts unchanged. A challenge with `language: typescript` is type-checked by the official compiler, pinned to one version so the browser and the server report the same errors, and the emitted JavaScript runs in the Worker, the DOM sandbox or QuickJS as usual. Compiler options are fixed (`strict`, ES2022, the ES2022 libs plus `webworker` or `dom`), the compiler reads only the bundled lib files, and source over 64 KB or type checking over 2 seconds is refused. `prepareSource` in `packages/evaluators` is the one place both hosts turn submitted source into runnable JavaScript plus compiler errors. The `typeCheck` check passes when the code has no type errors; its optional `typeTests` are appended for checking only, never run, and a `// @ts-expect-error` line that compiles fails the check. In the browser the compiler loads in its own Worker only when a TypeScript challenge opens. The parity corpus in `packages/language-typescript/src/parityCorpus.ts` must give the same compiler error codes and check results in Node, in QuickJS (`apps/server/src/services/typescript-parity.test.ts`) and in real Chromium and Firefox (`apps/web/e2e/typescript-parity.spec.ts`).

Future adapters may include Python, Java, C#, Go, or others without changing curriculum navigation or progress architecture.

## Syntax highlighting
Highlighting should come from a real language grammar/tokenizer or editor language extension, not hand-authored regex rules. Error decoration is a separate visual layer from syntax token coloring.

## Sandbox requirement
User code execution must be isolated, resource-limited, cancellable, and unable to access privileged application/server resources.

Browser JavaScript runs in a disposable Web Worker. The runner enforces a hard timeout, terminates and recreates the worker, caps output, exposes no application credentials, and supports runtime reset. DOM code runs in a disposable `<iframe sandbox="allow-scripts">` without `allow-same-origin`, giving it an opaque origin. Its `srcdoc` carries a default-deny CSP, credentialless network allowlist, in-memory opt-in storage, runtime/output caps, and a per-run message token. Network, storage, timers, DOM APIs, and similar capabilities are declared per challenge or project rather than granted globally.

A same-origin Web Worker protects interface responsiveness but is not, by itself, a complete hostile-code security boundary. The language exercise runtime denies common network, storage, and worker-spawning globals by default; browser/DOM execution uses the opaque-origin boundary above. Authenticated correctness is independently re-evaluated in a fresh QuickJS WASM runtime with memory, stack, time, source, and output limits and no host bindings. Client evaluation never authorizes XP or mastery.

QuickJS lacks some platform APIs that browsers provide, so the authority installs in-isolate preludes before learner source: `structuredClone`, the minimal DOM (DOM exercises only), and `abortControllerPrelude()` (`AbortController`, `AbortSignal` including `abort`, `any` and `timeout` when timers exist, `EventTarget`, `Event`, `CustomEvent`, `DOMException` and `queueMicrotask`). Each prelude defines a global only when it is missing. Cancellation and event behaviour is pinned by the parity corpus in `packages/language-javascript/src/abortParityCorpus.ts`, which must pass under Node's native implementation, under QuickJS in both environments (`apps/server/src/services/abort-parity.test.ts`), and in real Chromium and Firefox Workers and DOM sandboxes (`apps/web/e2e/abort-parity.spec.ts`). Platform error *messages* differ and are not part of the contract; curriculum checks compare error names and reasons.
