/**
 * Lightweight, deterministic CSS stylesheet parser & semantic query helpers
 * for CSS & Design project evaluation (`virtual:css`).
 *
 * Designed to accept equivalent valid CSS implementations (different property
 * ordering, token names, or equivalent units/selectors) rather than enforcing
 * an exact reference stylesheet.
 */

export interface CssDeclaration {
  property: string
  value: string
}

export interface CssRule {
  selector: string
  selectors: string[]
  media: string | null
  declarations: CssDeclaration[]
}

export interface ParsedStylesheet {
  rules: CssRule[]
  tokens: Record<string, string>
}

export function stripCssComments(css: string): string {
  let out = ''
  let i = 0
  let inString: string | null = null
  while (i < css.length) {
    const ch = css[i]!
    const next = css[i + 1]
    if (inString) {
      out += ch
      if (ch === '\\' && next !== undefined) {
        out += next
        i += 2
        continue
      }
      if (ch === inString) inString = null
      i++
      continue
    }
    if (ch === '"' || ch === "'") {
      inString = ch
      out += ch
      i++
      continue
    }
    if (ch === '/' && next === '*') {
      const end = css.indexOf('*/', i + 2)
      i = end === -1 ? css.length : end + 2
      continue
    }
    out += ch
    i++
  }
  return out
}

function splitTopLevelDeclarations(block: string): CssDeclaration[] {
  const declarations: CssDeclaration[] = []
  let current = ''
  let parenDepth = 0
  let inString: string | null = null
  for (let i = 0; i < block.length; i++) {
    const ch = block[i]!
    if (inString) {
      current += ch
      if (ch === '\\' && i + 1 < block.length) {
        current += block[++i]!
      } else if (ch === inString) {
        inString = null
      }
      continue
    }
    if (ch === '"' || ch === "'") {
      inString = ch
      current += ch
      continue
    }
    if (ch === '(') parenDepth++
    else if (ch === ')' && parenDepth > 0) parenDepth--

    if (ch === ';' && parenDepth === 0) {
      pushDecl(current, declarations)
      current = ''
    } else {
      current += ch
    }
  }
  pushDecl(current, declarations)
  return declarations
}

function pushDecl(raw: string, out: CssDeclaration[]): void {
  const trimmed = raw.trim()
  if (!trimmed) return
  const colon = trimmed.indexOf(':')
  if (colon <= 0) return
  const property = trimmed.slice(0, colon).trim().toLowerCase()
  const value = trimmed.slice(colon + 1).replace(/\s+/g, ' ').trim()
  if (property && value) out.push({ property, value })
}

function parseBlock(body: string, media: string | null, out: CssRule[]): void {
  let i = 0
  while (i < body.length) {
    const open = body.indexOf('{', i)
    if (open === -1) break
    const header = body.slice(i, open).replace(/\s+/g, ' ').trim()
    let depth = 1
    let j = open + 1
    let inString: string | null = null
    while (j < body.length && depth > 0) {
      const ch = body[j]!
      if (inString) {
        if (ch === '\\' && j + 1 < body.length) j++
        else if (ch === inString) inString = null
      } else if (ch === '"' || ch === "'") {
        inString = ch
      } else if (ch === '{') {
        depth++
      } else if (ch === '}') {
        depth--
      }
      j++
    }
    const inner = body.slice(open + 1, j - 1)
    if (header.startsWith('@media')) {
      const condition = header.slice(6).trim()
      parseBlock(inner, media ? `${media} and ${condition}` : condition, out)
    } else if (!header.startsWith('@keyframes') && !header.startsWith('@font-face')) {
      const declarations = splitTopLevelDeclarations(inner)
      if (header && declarations.length > 0) {
        const selectors = header.split(',').map((s) => s.trim()).filter(Boolean)
        out.push({ selector: header, selectors, media, declarations })
      }
    }
    i = j
  }
}

export function parseStylesheet(css: string): ParsedStylesheet {
  const clean = stripCssComments(css)
  const rules: CssRule[] = []
  parseBlock(clean, null, rules)
  const tokens: Record<string, string> = {}
  for (const rule of rules) {
    for (const decl of rule.declarations) {
      if (decl.property.startsWith('--')) {
        tokens[decl.property] = decl.value
      }
    }
  }
  return { rules, tokens }
}

function matchesPattern(value: string, matcher: string | RegExp): boolean {
  return typeof matcher === 'string' ? value.includes(matcher) : matcher.test(value)
}

export function rulesMatching(
  parsed: ParsedStylesheet,
  selectorMatcher: string | RegExp,
  options: { media?: string | RegExp | null } = {},
): CssRule[] {
  return parsed.rules.filter((rule) => {
    if (options.media !== undefined) {
      if (options.media === null && rule.media !== null) return false
      if (options.media !== null && (!rule.media || !matchesPattern(rule.media, options.media))) return false
    }
    return rule.selectors.some((sel) => matchesPattern(sel, selectorMatcher))
  })
}

export function hasDeclaration(
  rules: CssRule[],
  propertyMatcher: string | RegExp,
  valueMatcher?: string | RegExp,
): boolean {
  return rules.some((rule) =>
    rule.declarations.some((decl) => {
      if (!matchesPattern(decl.property, propertyMatcher)) return false
      if (valueMatcher === undefined) return true
      return matchesPattern(decl.value, valueMatcher)
    }),
  )
}

export function usesVar(rules: CssRule[], propertyMatcher?: string | RegExp, varNameMatcher?: string | RegExp): boolean {
  return rules.some((rule) =>
    rule.declarations.some((decl) => {
      if (propertyMatcher !== undefined && !matchesPattern(decl.property, propertyMatcher)) return false
      const matches = decl.value.match(/var\(\s*(--[a-zA-Z0-9_-]+)/g)
      if (!matches) return false
      if (varNameMatcher === undefined) return true
      return matches.some((m) => matchesPattern(m, varNameMatcher))
    }),
  )
}

export const VIRTUAL_CSS_SOURCE = String.raw`
export function stripCssComments(css) {
  let out = '';
  let i = 0;
  let inString = null;
  while (i < css.length) {
    const ch = css[i];
    const next = css[i + 1];
    if (inString) {
      out += ch;
      if (ch === '\\' && next !== undefined) { out += next; i += 2; continue; }
      if (ch === inString) inString = null;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") { inString = ch; out += ch; i++; continue; }
    if (ch === '/' && next === '*') {
      const end = css.indexOf('*/', i + 2);
      i = end === -1 ? css.length : end + 2;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function pushDecl(raw, out) {
  const trimmed = raw.trim();
  if (!trimmed) return;
  const colon = trimmed.indexOf(':');
  if (colon <= 0) return;
  const property = trimmed.slice(0, colon).trim().toLowerCase();
  const value = trimmed.slice(colon + 1).replace(/\s+/g, ' ').trim();
  if (property && value) out.push({ property, value });
}

function splitTopLevelDeclarations(block) {
  const declarations = [];
  let current = '';
  let parenDepth = 0;
  let inString = null;
  for (let i = 0; i < block.length; i++) {
    const ch = block[i];
    if (inString) {
      current += ch;
      if (ch === '\\' && i + 1 < block.length) current += block[++i];
      else if (ch === inString) inString = null;
      continue;
    }
    if (ch === '"' || ch === "'") { inString = ch; current += ch; continue; }
    if (ch === '(') parenDepth++;
    else if (ch === ')' && parenDepth > 0) parenDepth--;
    if (ch === ';' && parenDepth === 0) {
      pushDecl(current, declarations);
      current = '';
    } else {
      current += ch;
    }
  }
  pushDecl(current, declarations);
  return declarations;
}

function parseBlock(body, media, out) {
  let i = 0;
  while (i < body.length) {
    const open = body.indexOf('{', i);
    if (open === -1) break;
    const header = body.slice(i, open).replace(/\s+/g, ' ').trim();
    let depth = 1;
    let j = open + 1;
    let inString = null;
    while (j < body.length && depth > 0) {
      const ch = body[j];
      if (inString) {
        if (ch === '\\' && j + 1 < body.length) j++;
        else if (ch === inString) inString = null;
      } else if (ch === '"' || ch === "'") {
        inString = ch;
      } else if (ch === '{') depth++;
      else if (ch === '}') depth--;
      j++;
    }
    const inner = body.slice(open + 1, j - 1);
    if (header.startsWith('@media')) {
      const condition = header.slice(6).trim();
      parseBlock(inner, media ? media + ' and ' + condition : condition, out);
    } else if (!header.startsWith('@keyframes') && !header.startsWith('@font-face')) {
      const declarations = splitTopLevelDeclarations(inner);
      if (header && declarations.length > 0) {
        const selectors = header.split(',').map((s) => s.trim()).filter(Boolean);
        out.push({ selector: header, selectors, media, declarations });
      }
    }
    i = j;
  }
}

export function parseStylesheet(css) {
  const clean = stripCssComments(css);
  const rules = [];
  parseBlock(clean, null, rules);
  const tokens = {};
  for (const rule of rules) {
    for (const decl of rule.declarations) {
      if (decl.property.startsWith('--')) tokens[decl.property] = decl.value;
    }
  }
  return { rules, tokens };
}

function matchesPattern(value, matcher) {
  return typeof matcher === 'string' ? value.includes(matcher) : matcher.test(value);
}

export function rulesMatching(parsed, selectorMatcher, options) {
  const opts = options || {};
  return parsed.rules.filter((rule) => {
    if (opts.media !== undefined) {
      if (opts.media === null && rule.media !== null) return false;
      if (opts.media !== null && (!rule.media || !matchesPattern(rule.media, opts.media))) return false;
    }
    return rule.selectors.some((sel) => matchesPattern(sel, selectorMatcher));
  });
}

export function hasDeclaration(rules, propertyMatcher, valueMatcher) {
  return rules.some((rule) =>
    rule.declarations.some((decl) => {
      if (!matchesPattern(decl.property, propertyMatcher)) return false;
      if (valueMatcher === undefined) return true;
      return matchesPattern(decl.value, valueMatcher);
    })
  );
}

export function usesVar(rules, propertyMatcher, varNameMatcher) {
  return rules.some((rule) =>
    rule.declarations.some((decl) => {
      if (propertyMatcher !== undefined && !matchesPattern(decl.property, propertyMatcher)) return false;
      const matches = decl.value.match(/var\(\s*(--[a-zA-Z0-9_-]+)/g);
      if (!matches) return false;
      if (varNameMatcher === undefined) return true;
      return matches.some((m) => matchesPattern(m, varNameMatcher));
    })
  );
}
`

export function virtualCssSource(): string {
  return VIRTUAL_CSS_SOURCE
}
