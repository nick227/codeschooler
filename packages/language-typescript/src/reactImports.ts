import ts from 'typescript'
import { isReactModuleSpecifier, REACT_MODULES_GLOBAL } from '@code-trainer/language-react/modules'

/**
 * A single-file React challenge runs as one script, so its imports from React
 * become reads from the module table the runtime provides:
 *
 *   import { useState } from 'react'  →  const { useState } = __ct_react_modules["react"];
 *
 * Each import is replaced in place, keeping its line count, so line numbers
 * in errors still match the learner's code. Other imports are left alone;
 * the compiler has already reported them.
 */
export function rewriteReactImports(js: string): string {
  const file = ts.createSourceFile('emitted.js', js, ts.ScriptTarget.ES2022, true, ts.ScriptKind.JS)
  const edits: Array<{ start: number; end: number; text: string }> = []
  for (const statement of file.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue
    const specifier = statement.moduleSpecifier.text
    if (!isReactModuleSpecifier(specifier)) continue
    const source = `${REACT_MODULES_GLOBAL}[${JSON.stringify(specifier)}]`
    const declarations: string[] = []
    const clause = statement.importClause
    if (clause?.name) declarations.push(`const ${clause.name.text} = ${source};`)
    const bindings = clause?.namedBindings
    if (bindings && ts.isNamespaceImport(bindings)) declarations.push(`const ${bindings.name.text} = ${source};`)
    if (bindings && ts.isNamedImports(bindings) && bindings.elements.length > 0) {
      const names = bindings.elements.map((element) => (element.propertyName ? `${element.propertyName.text}: ${element.name.text}` : element.name.text))
      declarations.push(`const { ${names.join(', ')} } = ${source};`)
    }
    const start = statement.getStart(file)
    const original = js.slice(start, statement.end)
    const newlines = original.split('\n').length - 1
    edits.push({ start, end: statement.end, text: declarations.join(' ') + '\n'.repeat(newlines) })
  }
  let out = js
  for (const edit of edits.reverse()) out = out.slice(0, edit.start) + edit.text + out.slice(edit.end)
  return out
}
