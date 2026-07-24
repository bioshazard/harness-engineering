/**
 * PROTOTYPE: Ask an implementation-native property checker for the same
 * Coffee merge witness found through the Alloy bridge.
 *
 * Usage:
 *   bun incubator/software-factories-fail/prototype/coffee-fast-check-witness.ts
 */
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'
import * as fc from 'fast-check'

import type {
  DomainEvent,
  Materialize,
  SignedEvent,
} from './coffee-behavior-model.ts'
import type { ReviewClaim } from './review-claim.ts'

const args = process.argv.slice(2)
const json = args.includes('--json')
const positional = args.filter((arg) => arg !== '--json')
const repository = resolve(positional[0] ?? 'tmp/coffee-instant')
const candidateRef = positional[1] ?? 'origin/codex/187-merge-existing-cards'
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

function correctedReducer(source: string) {
  const corrected = source
    .replace('    || target.deletedAt\n', '    || target.deletedAt !== undefined\n')
    .replace('      || source.deletedAt\n', '      || source.deletedAt !== undefined\n')
  if (corrected === source) throw new Error('Could not construct corrected control')
  return corrected
}

async function loadRevision(reducerOverride?: string) {
  const directory = await mkdtemp(join(tmpdir(), 'coffee-fast-check-'))
  for (const file of candidateFiles) {
    const source = file === reducerFile && reducerOverride ? reducerOverride : gitShow(file)
    await writeFile(join(directory, basename(file)), source)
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

function signed(eventValue: DomainEvent): SignedEvent {
  return { event: eventValue, authorKeyId: 'a-key', signature: 'probe' }
}

function trace(deletedAt: number) {
  const mergedAt = deletedAt + 1
  return [
    signed(event(1, 'card.created', { cardId: 'target', content: 'Target', authorName: 'A', createdAt: 0 })),
    signed(event(2, 'card.created', { cardId: 'source', content: 'Source', authorName: 'A', createdAt: 0 })),
    signed(event(3, 'card.deleted', { cardId: 'source', deletedAt })),
    signed(event(4, 'cards.merged', { sourceCardIds: ['source'], targetCardId: 'target', mergedAt })),
  ]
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

function deletedCardsDoNotMerge(materialize: Materialize, validate: Validator) {
  return fc.property(fc.integer({ min: 0, max: 1_000_000 }), (deletedAt) => {
    const events = trace(deletedAt)
    if (!events.every(({ event: item }) => validate(item))) {
      throw new Error('Generator produced an invalid protocol event')
    }
    const before = materialize(events.slice(0, -1))
    const after = materialize(events)
    if (canonical(before) !== canonical(after)) {
      throw new Error(`Deleted source merged at deletedAt=${deletedAt}`)
    }
  })
}

async function checkRevision(reducerOverride?: string) {
  const runtime = await loadRevision(reducerOverride)
  try {
    return fc.check(
      deletedCardsDoNotMerge(runtime.materialize, runtime.validate),
      { seed: 20_260_724, numRuns: 100 },
    )
  } finally {
    await runtime.cleanup()
  }
}

const candidateReducer = gitShow(reducerFile)
const candidate = await checkRevision()
const corrected = await checkRevision(correctedReducer(candidateReducer))
const deletedAt = candidate.counterexample?.[0]
if (typeof deletedAt !== 'number') throw new Error('fast-check did not find the expected witness')

const claim: ReviewClaim = {
  id: 'cards-live',
  statement: 'Deleted cards cannot participate in merge.',
  operation: 'cards.merged',
  owner: 'board.reducer',
  status: 'violated',
  witness: {
    deletedAt,
    trace: trace(deletedAt).map(({ event: item }) => ({
      type: item.type,
      payload: item.payload,
    })),
  },
  evidence: [
    {
      kind: 'execution',
      tool: 'fast-check',
      summary: `Real candidate materializer changes state for deletedAt=${deletedAt}; corrected control passes.`,
    },
  ],
  assumptions: ['The merge event time follows the deletion event time.'],
  unmodeled: ['Signature admission', 'Network delivery'],
}

const report = `# Coffee implementation-native semantic witness

HUMAN PROPERTY
  Deleted cards cannot participate in merge.

ENGINE
  fast-check 4.9.0
  target: real TypeScript materializer from ${candidateRef}
  translation to Alloy: none

CANDIDATE
  status: ${candidate.failed ? 'FAIL' : 'PASS'}
  counterexample: deletedAt=${deletedAt}
  runs: ${candidate.numRuns}
  shrinks: ${candidate.numShrinks}
  seed: ${candidate.seed}
  path: ${candidate.counterexamplePath}
  trace:
${trace(deletedAt).map(({ event: item }) => `    ${item.type} ${JSON.stringify(item.payload)}`).join('\n')}

CORRECTED CONTROL
  status: ${corrected.failed ? 'FAIL' : 'PASS'}
  runs: ${corrected.numRuns}

COMPARISON
  Alloy bridge: explains predicate disagreement and source semantics.
  fast-check: executes implementation directly and returns the same witness.

VERDICT
  ${candidate.failed && !corrected.failed && deletedAt === 0 ? 'PASS' : 'FAIL'} implementation-native checking reproduces the semantic witness.`

console.log(json ? JSON.stringify(claim) : report)

if (!candidate.failed || corrected.failed || deletedAt !== 0) process.exitCode = 1
