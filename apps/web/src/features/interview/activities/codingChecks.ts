import { checkChallenge, describeCheckTitle } from '@code-trainer/evaluators'
import { DEFAULT_RUNTIME_MANIFEST } from '@code-trainer/language-javascript'
import type { InterviewItemData } from '@code-trainer/sdk'
import { challengeLanguage, checkContextFor } from '../../workspace/languageTools'

type Challenge = NonNullable<InterviewItemData['challenge']>

/** Runs a coding answer in the browser sandbox (disposable Worker) and reports each check. */
export async function runBrowserChecks(challenge: Challenge, source: string) {
  const runtime = challenge.runtime ?? DEFAULT_RUNTIME_MANIFEST
  const result = await checkChallenge(source, challenge as never, {
    lastSuccessfulRunSource: source,
    executionOptions: { timeoutMs: runtime.timeoutMs, maxOutputBytes: runtime.maxOutputBytes, capabilities: runtime.capabilities },
    ...checkContextFor(challengeLanguage(challenge), challenge),
  })
  return {
    result,
    outcomes: result.outcomes,
    checks: challenge.checks.map((check, index) => ({
      label: result.outcomes[index]?.label ?? describeCheckTitle(check as never),
      passed: result.outcomes[index]?.passed ?? false,
    })),
  }
}
