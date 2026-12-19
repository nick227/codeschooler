import ts from 'typescript'

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const DIGIT = new Map([...BASE64].map((char, index) => [char, index]))

/** Decodes one source-map segment's base64 VLQ fields. */
function decodeSegment(segment: string): number[] {
  const values: number[] = []
  let value = 0
  let shift = 0
  for (const char of segment) {
    const digit = DIGIT.get(char) ?? 0
    value += (digit & 31) << shift
    if (digit & 32) {
      shift += 5
      continue
    }
    values.push(value & 1 ? -(value >>> 1) : value >>> 1)
    value = 0
    shift = 0
  }
  return values
}

/** For each emitted line, the 0-based source line of its first mapped token, if any. */
function firstSourceLines(mappings: string): Array<number | undefined> {
  let sourceLine = 0
  return mappings.split(';').map((line) => {
    let first: number | undefined
    for (const segment of line.split(',')) {
      if (!segment) continue
      const fields = decodeSegment(segment)
      if (fields.length < 4) continue
      sourceLine += fields[2]!
      first ??= sourceLine
    }
    return first
  })
}

/** Emitted line indexes that begin inside a template literal, where a line break is part of the string. */
function linesInsideTemplates(js: string): Set<number> {
  const file = ts.createSourceFile('emitted.js', js, ts.ScriptTarget.ES2022, false, ts.ScriptKind.JS)
  const inside = new Set<number>()
  const mark = (node: ts.Node) => {
    const first = file.getLineAndCharacterOfPosition(node.getStart(file)).line
    const last = file.getLineAndCharacterOfPosition(node.end).line
    for (let line = first + 1; line <= last; line++) inside.add(line)
  }
  const visit = (node: ts.Node): void => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) mark(node)
    node.forEachChild(visit)
  }
  visit(file)
  return inside
}

/**
 * Compiles TypeScript to JavaScript and keeps every statement on the line it
 * had in the TypeScript file, so a runtime error's line number points at the
 * learner's own code. Type-only lines such as interfaces become blank lines.
 * Code the compiler adds or moves (class fields from parameter properties,
 * for example) joins the line it came from. Comments are removed, and a line
 * that continues a template literal is never joined, so joining is safe.
 */
export function transpilePreservingLines(source: string, fileName = 'module.ts'): string {
  const output = ts.transpileModule(source, {
    fileName,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      sourceMap: true,
      removeComments: true,
      // .tsx and .jsx use React's automatic runtime, which imports react/jsx-runtime.
      ...(/\.[jt]sx$/.test(fileName) ? { jsx: ts.JsxEmit.ReactJSX } : {}),
    },
    reportDiagnostics: false,
  })
  const map = JSON.parse(output.sourceMapText ?? '{"mappings":""}') as { mappings: string }
  const js = output.outputText.replace(/\n?\/\/# sourceMappingURL=.*\s*$/, '')
  const emitted = js.split('\n')
  const targets = firstSourceLines(map.mappings)
  const continuation = linesInsideTemplates(js)
  const lines: string[] = []
  emitted.forEach((text, index) => {
    const target = targets[index]
    if (continuation.has(index) || target === undefined) {
      lines.push(text)
      return
    }
    while (lines.length < target) lines.push('')
    if (lines.length > target && lines.length > 0) lines[lines.length - 1] = `${lines[lines.length - 1]} ${text.trimStart()}`.trimStart()
    else lines.push(text)
  })
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  return `${lines.join('\n')}\n`
}
