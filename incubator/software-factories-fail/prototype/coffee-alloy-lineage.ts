/**
 * PROTOTYPE: Use Alloy for a relational lineage invariant, then replay its
 * two-merge cycle through the real and weakened Coffee reducers.
 *
 * Usage:
 *   bun incubator/software-factories-fail/prototype/coffee-alloy-lineage.ts
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import type {
  BoardState,
  DomainEvent,
  Materialize,
  SignedEvent,
} from './coffee-behavior-model.ts'
import type { ReviewClaim } from './review-claim.ts'

const ALLOY_VERSION = '6.2.0'
const ALLOY_SHA256 = '6b8c1cb5bc93bedfc7c61435c4e1ab6e688a242dc702a394628d9a9801edb78d'
const ALLOY_URL = `https://github.com/AlloyTools/org.alloytools.alloy/releases/download/v${ALLOY_VERSION}/org.alloytools.alloy.dist.jar`

const args = process.argv.slice(2)
const json = args.includes('--json')
const positional = args.filter((arg) => arg !== '--json')
const repository = resolve(positional[0] ?? 'tmp/coffee-instant')
const candidateRef = positional[1] ?? 'origin/codex/187-merge-existing-cards'
const workshopRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const alloyJar = join(workshopRoot, 'tmp', 'alloy', `alloy-${ALLOY_VERSION}.jar`)
const alloyModel = join(dirname(fileURLToPath(import.meta.url)), 'coffee_merge_lineage.als')
const reducerFile = 'src/features/p2p-board/lib/p2pProtocolReducers.ts'
const candidateFiles = [
  'src/features/p2p-board/lib/p2pProtocol.ts',
  reducerFile,
  'src/features/p2p-board/lib/p2pProtocolValidation.ts',
  'src/features/p2p-board/lib/p2pConstants.ts',
]

type Validator = (event: DomainEvent) => boolean

function gitShow(file: string) {
  return execFileSync('git', ['show', `${candidateRef}:${file}`], {
    cwd: repository,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

function weakenTargetPrecondition(source: string) {
  const changed = source.replace(
    '    target.mergedIntoId\n    || target.deletedAt\n',
    '    false\n    || false\n',
  )
  if (changed === source) throw new Error('Could not weaken target precondition')
  return changed
}

async function ensureAlloy() {
  await mkdir(dirname(alloyJar), { recursive: true })
  let bytes: Uint8Array
  try {
    bytes = await readFile(alloyJar)
  } catch {
    const response = await fetch(ALLOY_URL)
    if (!response.ok) throw new Error(`Cannot download Alloy ${ALLOY_VERSION}: ${response.status}`)
    bytes = new Uint8Array(await response.arrayBuffer())
    await writeFile(alloyJar, bytes)
  }
  const digest = createHash('sha256').update(bytes).digest('hex')
  if (digest !== ALLOY_SHA256) throw new Error(`Unexpected Alloy digest: ${digest}`)
}

async function checkAlloy() {
  await ensureAlloy()
  const output = await mkdtemp(join(tmpdir(), 'coffee-alloy-lineage-'))
  try {
    execFileSync('java', [
      '-jar',
      alloyJar,
      'exec',
      '-q',
      '-t',
      'json',
      '-o',
      output,
      alloyModel,
    ], { stdio: ['ignore', 'ignore', 'pipe'] })
    const files = await readdir(output)
    const weakName = files.find((name) => name.startsWith('weakMergeCreatesCycle-solution-'))
    const strictName = files.find((name) => name.startsWith('StrictMergePreservesAcyclic-solution-'))
    if (!weakName) throw new Error('Alloy did not find the expected weak-precondition cycle')
    const weak = JSON.parse(await readFile(join(output, weakName), 'utf8')) as {
      instances: Array<{
        skolems: Record<string, { data: string[][] }>
        values: Record<string, { mergedInto?: string[][] }>
      }>
    }
    const instance = weak.instances[0]
    const skolem = (suffix: string) => Object.entries(instance.skolems)
      .find(([name]) => name.endsWith(suffix))?.[1].data[0][0]
    const pre = skolem('_pre')
    const source = skolem('_source')
    const target = skolem('_target')
    if (!pre || !source || !target) throw new Error('Alloy witness lacks merge roles')
    const preRelation: string[][] = instance.values[pre]?.mergedInto ?? []
    return {
      weakCycleFound: preRelation.some(([from, to]) => from === target && to === source),
      strictCounterexampleFound: Boolean(strictName),
      abstractTrace: ['target → source', 'source → target'],
    }
  } finally {
    await rm(output, { recursive: true, force: true })
  }
}

async function load(reducerSource: string) {
  const directory = await mkdtemp(join(tmpdir(), 'coffee-lineage-replay-'))
  for (const file of candidateFiles) {
    await writeFile(
      join(directory, basename(file)),
      file === reducerFile ? reducerSource : gitShow(file),
    )
  }
  const nonce = Date.now()
  const protocol = await import(`${pathToFileURL(join(directory, 'p2pProtocol.ts')).href}?probe=${nonce}`)
  const validation = await import(`${pathToFileURL(join(directory, 'p2pProtocolValidation.ts')).href}?probe=${nonce}`)
  return {
    materialize: protocol.materializeProtocolBoard as Materialize,
    validate: validation.isValidDomainEvent as Validator,
    cleanup: () => rm(directory, { recursive: true, force: true }),
  }
}

function event(authorSeq: number, type: string, payload: Record<string, unknown>): DomainEvent {
  return {
    id: `a:${authorSeq}`,
    sessionId: 'room',
    authorId: 'a',
    authorSeq,
    scope: 'room',
    type,
    payload,
  }
}

function signed(value: DomainEvent): SignedEvent {
  return { event: value, authorKeyId: 'a-key', signature: 'probe' }
}

function cycleTrace() {
  return [
    signed(event(1, 'card.created', { cardId: 'source', content: 'Source', authorName: 'A', createdAt: 0 })),
    signed(event(2, 'card.created', { cardId: 'target', content: 'Target', authorName: 'A', createdAt: 0 })),
    signed(event(3, 'cards.merged', { sourceCardIds: ['target'], targetCardId: 'source', mergedAt: 1 })),
    signed(event(4, 'cards.merged', { sourceCardIds: ['source'], targetCardId: 'target', mergedAt: 2 })),
  ]
}

function hasLineageCycle(board: BoardState) {
  for (const start of Object.keys(board.cards)) {
    const seen = new Set<string>()
    let current: string | undefined = start
    while (current) {
      if (seen.has(current)) return true
      seen.add(current)
      current = board.cards[current]?.mergedIntoId
    }
  }
  return false
}

async function replay(reducerSource: string) {
  const runtime = await load(reducerSource)
  try {
    const events = cycleTrace()
    const board = runtime.materialize(events)
    return {
      allEventsValid: events.every(({ event: item }) => runtime.validate(item)),
      cycle: hasLineageCycle(board),
      lineage: Object.fromEntries(Object.values(board.cards)
        .filter((card) => card.mergedIntoId)
        .map((card) => [card.id, card.mergedIntoId])),
    }
  } finally {
    await runtime.cleanup()
  }
}

const source = gitShow(reducerFile)
const alloy = await checkAlloy()
const strict = await replay(source)
const weak = await replay(weakenTargetPrecondition(source))
const pass = alloy.weakCycleFound
  && !alloy.strictCounterexampleFound
  && strict.allEventsValid
  && !strict.cycle
  && weak.cycle

const claim: ReviewClaim = {
  id: 'merge-lineage-acyclic',
  statement: 'Merge lineage remains acyclic.',
  operation: 'cards.merged',
  owner: 'board.reducer',
  status: pass ? 'supported' : 'violated',
  witness: {
    weakPreconditionTrace: alloy.abstractTrace,
    candidateCycle: strict.cycle,
    weakenedCycle: weak.cycle,
  },
  evidence: [
    {
      kind: 'model',
      tool: `Alloy ${ALLOY_VERSION}`,
      summary: 'Strict target liveness preserves acyclicity within four cards.',
    },
    {
      kind: 'execution',
      tool: 'Coffee materializer',
      summary: 'Candidate rejects the cycle trace; weakened target checks admit it.',
    },
  ],
  assumptions: ['At most four cards', 'Lineage is represented by one optional target per card'],
  unmodeled: ['Unbounded card populations', 'External data corruption'],
}

const report = `# Coffee relational lineage witness

HUMAN INVARIANT
  Merge lineage is acyclic.

ALLOY
  weak target precondition: ${alloy.weakCycleFound ? 'SAT cycle' : 'no cycle'}
  strict target precondition: ${alloy.strictCounterexampleFound ? 'SAT counterexample' : 'UNSAT within scope'}
  abstract trace: ${alloy.abstractTrace.join(' then ')}

REAL REDUCER REPLAY
  protocol events valid: ${strict.allEventsValid ? 'yes' : 'no'}
  candidate cycle: ${strict.cycle ? 'yes' : 'no'}
  weakened-target cycle: ${weak.cycle ? 'yes' : 'no'}
  weakened lineage: ${JSON.stringify(weak.lineage)}

DISTINCT VALUE
  Alloy searches arbitrary bounded lineage relations and finds the two-step
  shape that closes a cycle. Concrete replay checks correspondence to Coffee.

VERDICT
  ${pass ? 'PASS' : 'FAIL'} relational modeling earns a separate role.`

console.log(json ? JSON.stringify(claim) : report)

if (!pass) process.exitCode = 1
