#!/usr/bin/env tsx
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'fs'
import { dirname, join, relative, resolve } from 'path'

type Pillar = 'learn' | 'projects' | 'interview' | 'knowledge'

const ROOT = resolve(__dirname, '..')
const TEMPLATES = join(ROOT, 'content/_templates')

const ARCHETYPES: Record<Pillar, Record<string, string>> = {
  learn: {
    implementation: 'implementation.yaml',
    debugging: 'debugging.yaml',
    refactoring: 'debugging.yaml',
    'output-prediction': 'output-prediction.yaml',
    'code-completion': 'implementation.yaml',
  },
  // Projects are multi-file applications: the template is a YAML file plus a
  // starter/solutions/checks tree copied to content/javascript/projects/trees/<id>/.
  projects: {
    greenfield: 'application/project.yaml',
    'feature-addition': 'application/project.yaml',
    'bug-fixing': 'application/project.yaml',
    architecture: 'application/project.yaml',
  },
  interview: {
    'coding-problem': 'coding-problem.yaml',
    'technical-explanation': 'coding-problem.yaml',
    'system-design': 'coding-problem.yaml',
    'code-review': 'coding-problem.yaml',
  },
  knowledge: {
    'concept-assessment': 'concept-assessment.yaml',
    'code-interpretation': 'concept-assessment.yaml',
    comparison: 'concept-assessment.yaml',
    'scenario-analysis': 'concept-assessment.yaml',
  },
}

const DEST: Record<Pillar, (contentRoot: string, id: string) => string> = {
  learn: (contentRoot, id) => join(contentRoot, 'javascript/learn/sections', `${id}.yaml`),
  projects: (contentRoot, id) => join(contentRoot, 'javascript/projects', `${id}.yaml`),
  interview: (contentRoot, id) => join(contentRoot, 'javascript/learn/leetcode', `${id}.yaml`),
  knowledge: (contentRoot, id) => join(contentRoot, 'knowledge/javascript', `${id}.yaml`),
}

function usage(message?: string): never {
  if (message) console.error(`Error: ${message}\n`)
  console.error(`Usage:
  pnpm content:new <pillar> --archetype <name> --id <id> --module <module-id> [--title <title>] [--content-root <dir>] [--force]

Pillars: learn | projects | interview | knowledge
Module meaning: learn=section id, projects/knowledge=category id, interview=pattern id

Archetypes:
${Object.entries(ARCHETYPES)
    .map(([pillar, map]) => `  ${pillar}: ${Object.keys(map).join(', ')}`)
    .join('\n')}
`)
  process.exit(1)
}

function argValue(argv: string[], name: string): string | undefined {
  const index = argv.indexOf(name)
  if (index === -1) return undefined
  return argv[index + 1]
}

function main() {
  const argv = process.argv.slice(2)
  const pillar = argv[0] as Pillar | undefined
  if (!pillar || !(pillar in ARCHETYPES)) usage('pillar is required')

  const archetype = argValue(argv, '--archetype')
  const id = argValue(argv, '--id')
  const moduleId = argValue(argv, '--module')
  const title = argValue(argv, '--title') ?? id
  const contentRoot = resolve(argValue(argv, '--content-root') ?? join(ROOT, 'content'))
  const force = argv.includes('--force')

  if (!archetype) usage('--archetype is required')
  if (!id) usage('--id is required')
  if (!moduleId) usage('--module is required')

  const templateName = ARCHETYPES[pillar][archetype]
  if (!templateName) usage(`unknown archetype "${archetype}" for ${pillar}`)

  const templatePath = join(TEMPLATES, pillar, templateName)
  if (!existsSync(templatePath)) usage(`missing template ${relative(ROOT, templatePath)}`)

  const outPath = DEST[pillar](contentRoot, pillar === 'learn' ? moduleId : id)
  if (existsSync(outPath) && !force) {
    console.error(`Refusing to overwrite ${relative(ROOT, outPath)} (pass --force)`)
    process.exit(1)
  }

  const fill = (text: string) => text
    .replaceAll('__ID__', id)
    .replaceAll('__MODULE__', moduleId)
    .replaceAll('__TITLE__', title ?? id)
  const rendered = fill(readFileSync(templatePath, 'utf8')).replace(/^# archetype: .*$/m, `# archetype: ${archetype}`)

  const treeTemplate = join(dirname(templatePath), 'tree')
  const treeOut = join(contentRoot, 'javascript/projects/trees', id)
  if (pillar === 'projects' && existsSync(treeTemplate)) {
    if (existsSync(treeOut) && !force) {
      console.error(`Refusing to overwrite ${relative(ROOT, treeOut)} (pass --force)`)
      process.exit(1)
    }
    const copyTree = (from: string, to: string) => {
      for (const name of readdirSync(from)) {
        const source = join(from, name)
        const target = join(to, fill(name))
        if (statSync(source).isDirectory()) copyTree(source, target)
        else {
          mkdirSync(dirname(target), { recursive: true })
          writeFileSync(target, fill(readFileSync(source, 'utf8')))
        }
      }
    }
    copyTree(treeTemplate, treeOut)
    console.log(`✓ Scaffolded application tree → ${relative(ROOT, treeOut)}`)
  }

  mkdirSync(dirname(outPath), { recursive: true })
  writeFileSync(outPath, rendered)
  console.log(`✓ Scaffolded ${pillar}/${archetype} → ${relative(ROOT, outPath)}`)
  console.log('Next: replace TODO markers, wire skills/checks, then run pnpm content:validate')
}

main()
