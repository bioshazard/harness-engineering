/**
 * PROTOTYPE: Use TLA+/TLC to find divergent arrival orders, then replay those
 * orders through Coffee's direct reducer and canonical materializer.
 *
 * Usage:
 *   bun incubator/software-factories-fail/prototype/coffee-tla-convergence.ts
 */
import { spawnSync, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  mkdir,
  mkdtemp,
  readFile,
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
  Reducer,
  SignedEvent,
} from './coffee-behavior-model.ts'
import type { ReviewClaim } from './review-claim.ts'

const TLA_VERSION = '1.7.4'
const TLA_SHA256 = '936a262061c914694dfd669a543be24573c45d5aa0ff20a8b96b23d01e050e88'
const TLA_URL = `https://github.com/tlaplus/tlaplus/releases/download/v${TLA_VERSION}/tla2tools.jar`

const args = process.argv.slice(2)
const json = args.includes('--json')
const positional = args.filter((arg) => arg !== '--json')
const repository = resolve(positional[0] ?? 'tmp/coffee-instant')
const candidateRef = positional[1] ?? 'origin/codex/187-merge-existing-cards'
const prototypeDirectory = dirname(fileURLToPath(import.meta.url))
const workshopRoot = resolve(prototypeDirectory, '../../..')
const tlaJar = join(workshopRoot, 'tmp', 'tlaplus', `tla2tools-${TLA_VERSION}.jar`)
const specification = join(prototypeDirectory, 'CoffeeArrivalOrder.tla')
const naiveConfig = join(prototypeDirectory, 'CoffeeArrivalOrderNaive.cfg')
const canonicalConfig = join(prototypeDirectory, 'CoffeeArrivalOrderCanonical.cfg')
const reducerFile = 'src/features/p2p-board/lib/p2pProtocolReducers.ts'
const candidateFiles = [
  'src/features/p2p-board/lib/p2pProtocol.ts',
  reducerFile,
  'src/features/p2p-board/lib/p2pProtocolValidation.ts',
  'src/features/p2p-board/lib/p2pConstants.ts',
]

type EventName = 'merge' | 'update'
type Validator = (event: DomainEvent) => boolean

function gitShow(file: string) {
  return execFileSync('git', ['show', `${candidateRef}:${file}`], {
    cwd: repository,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

async function ensureTlc() {
  await mkdir(dirname(tlaJar), { recursive: true })
  let bytes: Uint8Array
  try {
    bytes = await readFile(tlaJar)
  } catch {
    const response = await fetch(TLA_URL)
    if (!response.ok) throw new Error(`Cannot download TLA+ tools ${TLA_VERSION}: ${response.status}`)
    bytes = new Uint8Array(await response.arrayBuffer())
    await writeFile(tlaJar, bytes)
  }
  const digest = createHash('sha256').update(bytes).digest('hex')
  if (digest !== TLA_SHA256) throw new Error(`Unexpected TLA+ tools digest: ${digest}`)
}

async function runTlc(config: string) {
  const metadata = await mkdtemp(join(tmpdir(), 'coffee-tlc-'))
  try {
    const result = spawnSync('java', [
      '-XX:+UseParallelGC',
      '-cp',
      tlaJar,
      'tlc2.TLC',
      '-nowarning',
      '-workers',
      '1',
      '-metadir',
      metadata,
      '-config',
      config,
      specification,
    ], { encoding: 'utf8' })
    return {
      status: result.status,
      output: `${result.stdout}${result.stderr}`,
    }
  } finally {
    await rm(metadata, { recursive: true, force: true })
  }
}

function parseOrders(output: string): Record<'a' | 'b', EventName[]> {
  const matches = [...output.matchAll(/orders = \[a \|-> <<(.*?)>>, b \|-> <<(.*?)>>\]/g)]
  const final = matches.at(-1)
  if (!final) throw new Error('TLC counterexample has no peer orders')
  const events = (value: string) =>
    [...value.matchAll(/"(merge|update)"/g)].map((match) => match[1] as EventName)
  return { a: events(final[1]), b: events(final[2]) }
}

function distinctStates(output: string) {
  return Number(output.match(/(\d+) distinct states found/)?.[1] ?? 0)
}

async function loadCandidate() {
  const directory = await mkdtemp(join(tmpdir(), 'coffee-tla-replay-'))
  for (const file of candidateFiles) {
    await writeFile(join(directory, basename(file)), gitShow(file))
  }
  const nonce = Date.now()
  const protocol = await import(`${pathToFileURL(join(directory, 'p2pProtocol.ts')).href}?probe=${nonce}`)
  const reducers = await import(`${pathToFileURL(join(directory, 'p2pProtocolReducers.ts')).href}?probe=${nonce}`)
  const validation = await import(`${pathToFileURL(join(directory, 'p2pProtocolValidation.ts')).href}?probe=${nonce}`)
  return {
    apply: reducers.applyDomainEvent as Reducer,
    materialize: protocol.materializeProtocolBoard as Materialize,
    validate: validation.isValidDomainEvent as Validator,
    cleanup: () => rm(directory, { recursive: true, force: true }),
  }
}

function event(
  id: string,
  authorId: string,
  authorSeq: number,
  type: string,
  payload: Record<string, unknown>,
): DomainEvent {
  return { id, sessionId: 'room', authorId, authorSeq, scope: 'room', type, payload }
}

function signed(value: DomainEvent): SignedEvent {
  return { event: value, authorKeyId: `${value.authorId}-key`, signature: 'probe' }
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  if (value && typeof value === 'object') {
    return `{${Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`)
      .join(',')}}`
  }
  return JSON.stringify(value)
}

async function replay(orders: Record<'a' | 'b', EventName[]>) {
  const runtime = await loadCandidate()
  try {
    const prefix = [
      signed(event('seed:1', 'seed', 1, 'card.created', {
        cardId: 'source',
        content: 'Original',
        authorName: 'Seed',
        createdAt: 1,
      })),
      signed(event('seed:2', 'seed', 2, 'card.created', {
        cardId: 'target',
        content: 'Target',
        authorName: 'Seed',
        createdAt: 2,
      })),
    ]
    const events: Record<EventName, SignedEvent> = {
      merge: signed(event('a:1', 'a', 1, 'cards.merged', {
        sourceCardIds: ['source'],
        targetCardId: 'target',
        mergedAt: 4,
      })),
      update: signed(event('b:1', 'b', 1, 'card.updated', {
        cardId: 'source',
        content: 'Stale',
        updatedAt: 5,
      })),
    }
    const initial = runtime.materialize(prefix)
    const applyOrder = (order: EventName[]) => order.reduce(
      (board, name) => runtime.apply(board, events[name].event),
      initial,
    )
    const materializeOrder = (order: EventName[]) =>
      runtime.materialize([...prefix, ...order.map((name) => events[name])])
    const naiveA = applyOrder(orders.a)
    const naiveB = applyOrder(orders.b)
    const canonicalA = materializeOrder(orders.a)
    const canonicalB = materializeOrder(orders.b)
    return {
      allEventsValid: [...prefix, ...Object.values(events)]
        .every(({ event: item }) => runtime.validate(item)),
      naiveConverges: canonical(naiveA) === canonical(naiveB),
      canonicalConverges: canonical(canonicalA) === canonical(canonicalB),
      naiveTargetContent: {
        a: naiveA.cards.target?.content,
        b: naiveB.cards.target?.content,
      },
      canonicalTargetContent: canonicalA.cards.target?.content,
    }
  } finally {
    await runtime.cleanup()
  }
}

await ensureTlc()
const naive = await runTlc(naiveConfig)
const canonicalCheck = await runTlc(canonicalConfig)
const orders = parseOrders(naive.output)
const concrete = await replay(orders)
const pass = naive.status === 12
  && naive.output.includes('Invariant NaiveConvergence is violated')
  && canonicalCheck.status === 0
  && concrete.allEventsValid
  && !concrete.naiveConverges
  && concrete.canonicalConverges

const claim: ReviewClaim = {
  id: 'peer-convergence',
  statement: 'Peers with the same accepted events compute the same board.',
  operation: 'materializeProtocolBoard',
  owner: 'board.protocol',
  status: pass ? 'supported' : 'violated',
  witness: {
    peerA: orders.a,
    peerB: orders.b,
    directReducerConverges: concrete.naiveConverges,
    canonicalMaterializerConverges: concrete.canonicalConverges,
  },
  evidence: [
    {
      kind: 'model',
      tool: `TLC ${TLA_VERSION}`,
      summary: 'Canonical replay has no convergence counterexample in the two-event model.',
    },
    {
      kind: 'execution',
      tool: 'Coffee materializer',
      summary: 'Concrete replay converges for the TLC counterexample orders.',
    },
  ],
  assumptions: ['One merge and one stale update', 'Canonical event-time ordering'],
  unmodeled: ['Message loss', 'Signature admission', 'Larger event histories'],
}

const report = `# Coffee temporal convergence witness

HUMAN INVARIANT
  Peers with the same accepted events compute the same board.

TLC
  naive arrival-order reduction: ${naive.status === 12 ? 'counterexample' : 'no counterexample'}
  canonical replay: ${canonicalCheck.status === 0 ? 'no counterexample' : 'failed'}
  naive states explored: ${distinctStates(naive.output)}
  canonical states explored: ${distinctStates(canonicalCheck.output)}
  peer a order: ${orders.a.join(' → ')}
  peer b order: ${orders.b.join(' → ')}

REAL COFFEE REPLAY
  protocol events valid: ${concrete.allEventsValid ? 'yes' : 'no'}
  direct arrival-order reducers converge: ${concrete.naiveConverges ? 'yes' : 'no'}
  canonical materializers converge: ${concrete.canonicalConverges ? 'yes' : 'no'}
  naive target a: ${JSON.stringify(concrete.naiveTargetContent.a)}
  naive target b: ${JSON.stringify(concrete.naiveTargetContent.b)}
  canonical target: ${JSON.stringify(concrete.canonicalTargetContent)}

ADAPTER LIMIT
  TLC 1.7.4 does not support the main-branch -dumpTrace option. This probe
  parses the released tool's textual trace and confirms it by concrete replay.

VERDICT
  ${pass ? 'PASS' : 'FAIL'} TLA+ earns the temporal-ordering role.`

console.log(json ? JSON.stringify(claim) : report)

if (!pass) process.exitCode = 1
