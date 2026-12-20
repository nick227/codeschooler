/**
 * Plain-language explanations for the compiler errors learners meet most
 * often. The compiler's own message is always kept alongside, so an
 * unmatched message falls back to it unchanged.
 */

type Translate = (match: RegExpMatchArray) => string

const RULES: Array<{ codes: number[]; pattern: RegExp; explain: Translate }> = [
  {
    // A misspelled property, or a JSX attribute such as class for className.
    // The suggestion is the useful part, even when it is nested in a longer error.
    codes: [2322, 2339, 2551, 2561],
    pattern: /Property '(.+?)' does not exist on type '.+?'\. Did you mean '(.+?)'\?/,
    explain: ([, property, suggestion]) => `There is no property named ${property} here. Did you mean ${suggestion}?`,
  },
  {
    // A JSX attribute the component does not declare. IntrinsicAttributes marks a component's props.
    codes: [2322],
    pattern: /Property '(.+?)' does not exist on type 'IntrinsicAttributes\b/,
    explain: ([, prop]) => `This component has no prop named ${prop}. Add it to the component's props type, or remove it here.`,
  },
  {
    codes: [2345],
    pattern: /^Argument of type '(.+?)' is not assignable to parameter of type '(.+?)'/,
    explain: ([, actual, expected]) => `This argument has the type ${actual}, but the function expects ${expected}.`,
  },
  {
    codes: [2322],
    pattern: /^Type '(.+?)' is not assignable to type '(.+?)'/,
    explain: ([, actual, expected]) => `A value of type ${actual} is used where the type ${expected} is required.`,
  },
  {
    codes: [2339],
    pattern: /^Property '(.+?)' does not exist on type '(.+?)'/,
    explain: ([, property, type]) => `The type ${type} has no property named ${property}.`,
  },
  {
    codes: [2353],
    pattern: /and '(.+?)' does not exist in type '(.+?)'/,
    explain: ([, property, type]) => `The type ${type} has no property named ${property}. Check the spelling.`,
  },
  {
    codes: [2741],
    pattern: /^Property '(.+?)' is missing in type '.+?' but required in type '(.+?)'/,
    explain: ([, property, type]) => `The object is missing the property ${property}, which the type ${type} requires.`,
  },
  {
    codes: [18047, 18048],
    pattern: /^'(.+?)' is possibly '(null|undefined)'/,
    explain: ([, name, empty]) => `${name} might be ${empty} here. Check for ${empty} before you use it.`,
  },
  {
    codes: [2531, 2532, 2533],
    pattern: /^Object is possibly '(null|undefined)'/,
    explain: ([, empty]) => `This value might be ${empty} here. Check for ${empty} before you use it.`,
  },
  {
    codes: [7006],
    pattern: /^Parameter '(.+?)' implicitly has an 'any' type/,
    explain: ([, name]) => `The parameter ${name} needs a type. Write it after the name with a colon.`,
  },
  {
    codes: [18046],
    pattern: /^'(.+?)' is of type 'unknown'/,
    explain: ([, name]) => `The type of ${name} is unknown. Check what it is first, for example with typeof or instanceof, before you use it.`,
  },
  {
    codes: [7053],
    pattern: /expression of type '(.+?)' can't be used to index type '(.+?)'/,
    explain: ([, key, type]) => `A key of type ${key} might not be a property of ${type}. Give the key a type such as keyof, so only real property names are allowed.`,
  },
  {
    codes: [2451],
    pattern: /^Cannot redeclare block-scoped variable '(.+?)'/,
    explain: ([, name]) => `${name} is already declared${['name', 'status', 'length', 'origin', 'self', 'close', 'event'].includes(name ?? '') ? ', as a global the browser provides' : ''}. Choose a different name.`,
  },
  {
    codes: [2554],
    pattern: /^Expected (\d+) arguments?, but got (\d+)/,
    explain: ([, expected, got]) => `This call passes ${got} argument${got === '1' ? '' : 's'}, but the function expects ${expected}.`,
  },
  {
    codes: [2493],
    pattern: /^Tuple type '(.+?)' of length '(\d+)' has no element at index '(\d+)'/,
    explain: ([, tuple, length, index]) => `The tuple ${tuple} has ${length} elements, so there is nothing at index ${index}.`,
  },
  {
    codes: [2304],
    pattern: /^Cannot find name '(.+?)'/,
    explain: ([, name]) => `${name} is not defined. Check the spelling, or declare it before you use it.`,
  },
  {
    codes: [2366],
    pattern: /^Function lacks ending return statement/,
    explain: () => 'Not every path through this function returns a value, but its return type says it always does.',
  },
  {
    codes: [2367],
    pattern: /^This comparison appears to be unintentional because the types '(.+?)' and '(.+?)' have no overlap/,
    explain: ([, left, right]) => `This comparison is always false: a value of type ${left} can never equal one of type ${right}.`,
  },
]

/** Finds the line a `// @ts-expect-error` comment applies to, and the reason written after it. */
function expectedErrorLine(testLines: string[], commentLine: number) {
  const comment = testLines[commentLine - 1] ?? ''
  const reason = comment.replace(/^.*@ts-expect-error\s*/, '').trim()
  const code = testLines.slice(commentLine).find((line) => line.trim() !== '')?.trim() ?? ''
  return { reason, code }
}

export function learnerMessage(code: number, message: string, testLines?: string[], line = 1): string {
  if (code === 2578) {
    if (!testLines) return 'This @ts-expect-error comment is not needed, because the next line has no type error.'
    const { reason, code: snippet } = expectedErrorLine(testLines, line)
    const because = reason ? ` (${reason})` : ''
    return `Your types accept something they should reject: \`${snippet}\` should be a type error${because}.`
  }
  // Errors in the type tests are shown after a "Type tests:" label, so the explanation stands alone.
  return translate(code, message)
}

function translate(code: number, message: string): string {
  for (const rule of RULES) {
    if (!rule.codes.includes(code)) continue
    const match = message.match(rule.pattern)
    if (match) return rule.explain(match)
  }
  return message
}
