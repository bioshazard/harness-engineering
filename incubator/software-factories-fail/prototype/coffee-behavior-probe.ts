/**
 * PROTOTYPE: Run bounded behavior witnesses against Coffee's real reducer.
 *
 * Interactive:
 *   bun incubator/software-factories-fail/prototype/coffee-behavior-probe.ts
 *
 * Batch:
 *   bun incubator/software-factories-fail/prototype/coffee-behavior-probe.ts --all
 */
import { execFileSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createInterface } from 'node:readline/promises'

import { runScenarios, type Materialize, type Reducer, type ScenarioResult } from './coffee-behavior-model.ts'

const args = process.argv.slice(2)
const batch = args.includes('--all')
const positional = args.filter((arg) => arg !== '--all')
const repository = resolve(positional[0] ?? 'tmp/coffee-instant')
const candidateRef = positional[1] ?? 'origin/codex/187-merge-existing-cards'

const candidateFiles = [
  'src/features/p2p-board/lib/p2pProtocol.ts',
  'src/features/p2p-board/lib/p2pProtocolReducers.ts',
  'src/features/p2p-board/lib/p2pProtocolValidation.ts',
  'src/features/p2p-board/lib/p2pConstants.ts',
]

function sourceAt(ref: string, file: string) {
  return execFileSync('git', ['show', `${ref}:${file}`], {
    cwd: repository,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

async function loadCandidate() {
  const directory = await mkdtemp(join(tmpdir(), 'coffee-behavior-probe-'))
  for (const file of candidateFiles) {
    await writeFile(join(directory, basename(file)), sourceAt(candidateRef, file))
  }
  const protocol = await import(`${pathToFileURL(join(directory, 'p2pProtocol.ts')).href}?probe=${Date.now()}`)
  const reducers = await import(`${pathToFileURL(join(directory, 'p2pProtocolReducers.ts')).href}?probe=${Date.now()}`)
  return {
    apply: reducers.applyDomainEvent as Reducer,
    materialize: protocol.materializeProtocolBoard as Materialize,
    cleanup: () => rm(directory, { recursive: true, force: true }),
  }
}

function format(value: unknown) {
  return JSON.stringify(value, null, 2)
}

function renderScenario(scenario: ScenarioResult) {
  console.log(`# ${scenario.title}`)
  console.log()
  console.log('Checks:')
  for (const check of scenario.checks) {
    console.log(`${check.pass ? 'PASS' : 'FAIL'} ${check.id}: ${check.statement}`)
  }
  console.log()
  console.log('Before:')
  console.log(format(scenario.before))
  console.log()
  console.log('Event:')
  console.log(format(scenario.event))
  console.log()
  console.log('After:')
  console.log(format(scenario.after))
}

function failingChecks(scenarios: ScenarioResult[]) {
  return scenarios.flatMap((scenario) => scenario.checks
    .filter((check) => !check.pass)
    .map((check) => ({ scenario, check })))
}

function printBatch(scenarios: ScenarioResult[]) {
  console.log('# Coffee merge behavior witnesses')
  console.log()
  for (const scenario of scenarios) {
    console.log(`## ${scenario.title}`)
    console.log()
    for (const check of scenario.checks) {
      console.log(`- ${check.pass ? 'PASS' : 'FAIL'} ${check.id}: ${check.statement}`)
    }
    console.log()
  }
  const failures = failingChecks(scenarios)
  if (failures.length === 0) {
    console.log('All declared conditions passed.')
    return
  }
  const smallest = failures
    .slice()
    .sort((left, right) =>
      format(left.scenario.witness ?? left.scenario).length
      - format(right.scenario.witness ?? right.scenario).length)[0]
  console.log('## Smallest failing witness')
  console.log()
  console.log(`${smallest.scenario.id}: ${smallest.check.id}`)
  console.log()
  console.log(format(smallest.scenario.witness ?? {
    before: smallest.scenario.before,
    event: smallest.scenario.event,
    after: smallest.scenario.after,
  }))
  process.exitCode = 1
}

async function runInteractive(scenarios: ScenarioResult[]) {
  const input = createInterface({ input: process.stdin, output: process.stdout })
  let selected = 0
  while (true) {
    console.clear()
    renderScenario(scenarios[selected])
    console.log()
    console.log('[1] happy  [2] stale  [3] invalid  [4] concurrent  [5] generated space  [q] quit')
    const answer = (await input.question('> ')).trim().toLowerCase()
    if (answer === 'q') break
    const next = Number(answer) - 1
    if (Number.isInteger(next) && next >= 0 && next < scenarios.length) selected = next
  }
  input.close()
}

const candidate = await loadCandidate()
try {
  const scenarios = runScenarios(candidate.apply, candidate.materialize)
  if (batch) printBatch(scenarios)
  else await runInteractive(scenarios)
} finally {
  await candidate.cleanup()
}
