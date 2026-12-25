// Bundles the game's rules as they were before the last changes of RULES, from the history of the main branch, into
// supabase/functions/trial-scores/past.ts. Needs the whole history, not a shallow clone.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build } from 'vite'

/** How many earlier versions stay accepted. */
const KEPT = 2
const TAPE = 'src/features/game/sim/tape.ts'
const OUT = 'supabase/functions/trial-scores/past.ts'

const git = (...args) => execFileSync('git', args, { maxBuffer: 2 ** 28 })
const rulesAt = (commit) => Number(/^export const RULES = (\d+)$/m.exec(git('show', `${commit}:${TAPE}`).toString())?.[1])

if (git('rev-parse', '--is-shallow-repository').toString().trim() === 'true') throw new Error('This needs the whole history: git fetch --unshallow')

// Only what main itself went through was ever live, so branches that were merged into it are left out
const found = new Map()
const current = rulesAt('HEAD')
for (const commit of git('log', '--first-parent', '--format=%H', '--', TAPE).toString().trim().split('\n')) {
  if (found.size === KEPT) break
  const before = `${commit}^1`
  let rules
  try {
    rules = rulesAt(before)
  } catch {
    break // The file starts here
  }
  if (!Number.isInteger(rules)) break
  if (rules !== current && !found.has(rules)) found.set(rules, git('rev-parse', before).toString().trim())
}

const folder = mkdtempSync(join(tmpdir(), 'past-rules-'))
try {
  for (const [rules, commit] of found) {
    mkdirSync(join(folder, `${rules}`))
    execFileSync('tar', ['-x', '-C', join(folder, `${rules}`)], { input: git('archive', commit, 'src/features/game', 'src/content', 'src/lib') })
    writeFileSync(join(folder, `${rules}.ts`), `export { RULES, MAX_TICKS, parseTape, replay, ticksIn } from './${rules}/${TAPE}'\nexport { resultsOf } from './${rules}/src/features/game/sim/results.ts'\n`)
  }
  const versions = [...found.keys()]
  writeFileSync(join(folder, 'all.ts'), `${versions.map((rules) => `import * as r${rules} from './${rules}.ts'\n`).join('')}export const past = [${versions.map((rules) => `r${rules}`).join(', ')}]\n`)
  const [{ output }] = await build({
    root: folder,
    configFile: false,
    logLevel: 'warn',
    build: { write: false, target: 'es2022', lib: { entry: 'all.ts', formats: ['es'] } },
  })
  writeFileSync(OUT, `/* eslint-disable */\n// @ts-nocheck\n// Written by scripts/past-rules.mjs. Don't commit it.\n${output[0].code}`)
} finally {
  rmSync(folder, { recursive: true })
}
console.log(`Rules ${current}, and still accepted: ${[...found].map(([rules, commit]) => `${rules} (${commit.slice(0, 7)})`).join(', ') || 'none'}`)
