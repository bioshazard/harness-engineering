/**
 * PROTOTYPE: Hold the merge contract fixed and measure which reducer mutants
 * it detects.
 *
 * Usage:
 *   bun incubator/software-factories-fail/prototype/coffee-mutation-calibration.ts
 */
import { execFileSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import type { Materialize, Reducer } from './coffee-behavior-model.ts'
import { generatedMergeStateSpace } from './coffee-merge-state-space.ts'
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

type Mutation = {
  id: string
  description: string
  source: string
  expected: 'detected' | 'survives'
}

function gitShow(file: string) {
  return execFileSync('git', ['show', `${candidateRef}:${file}`], {
    cwd: repository,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

function replaceOnce(source: string, before: string, after: string) {
  const changed = source.replace(before, after)
  if (changed === source) throw new Error(`Mutation target not found: ${before}`)
  return changed
}

function correctedReducer(source: string) {
  return replaceOnce(
    replaceOnce(
      source,
      '    || target.deletedAt\n',
      '    || target.deletedAt !== undefined\n',
    ),
    '      || source.deletedAt\n',
    '      || source.deletedAt !== undefined\n',
  )
}

function mutations(source: string): Mutation[] {
  return [
    {
      id: 'allow-duplicate-sources',
      description: 'Remove the unique-source precondition.',
      source: replaceOnce(
        source,
        '    || new Set(sourceCardIds).size !== sourceCardIds.length\n',
        '    || false\n',
      ),
      expected: 'detected',
    },
    {
      id: 'allow-target-as-source',
      description: 'Remove the source-target distinction.',
      source: replaceOnce(
        source,
        '    || sourceCardIds.includes(targetCardId)\n',
        '    || false\n',
      ),
      expected: 'detected',
    },
    {
      id: 'allow-active-source',
      description: 'Allow an active source card to merge.',
      source: replaceOnce(
        source,
        "      || source.state === 'active'\n",
        '      || false\n',
      ),
      expected: 'detected',
    },
    {
      id: 'drop-tombstone',
      description: 'Do not set the source deletion timestamp.',
      source: replaceOnce(
        source,
        '{ ...source!, deletedAt: mergedAt, mergedIntoId: target.id }',
        '{ ...source!, mergedIntoId: target.id }',
      ),
      expected: 'detected',
    },
    {
      id: 'drop-lineage',
      description: 'Do not record the surviving target.',
      source: replaceOnce(
        source,
        '{ ...source!, deletedAt: mergedAt, mergedIntoId: target.id }',
        '{ ...source!, deletedAt: mergedAt }',
      ),
      expected: 'detected',
    },
    {
      id: 'drop-content',
      description: 'Do not move source content to the target.',
      source: replaceOnce(
        source,
        "        content: [target.content, ...sources.map((source) => source!.content)].join('\\n\\n---\\n\\n'),",
        '        content: target.content,',
      ),
      expected: 'detected',
    },
    {
      id: 'drop-vote-move',
      description: 'Leave votes on source cards.',
      source: replaceOnce(
        source,
        '    votes,\n  }\n}\n\nfunction applyVoteCast',
        '    votes: board.votes,\n  }\n}\n\nfunction applyVoteCast',
      ),
      expected: 'detected',
    },
    {
      id: 'change-unrelated-timer',
      description: 'Change timer state during an otherwise valid merge.',
      source: replaceOnce(
        source,
        '    votes,\n  }\n}\n\nfunction applyVoteCast',
        '    votes,\n    timerEndAt: mergedAt,\n  }\n}\n\nfunction applyVoteCast',
      ),
      expected: 'survives',
    },
  ]
}

async function load(source: string) {
  const directory = await mkdtemp(join(tmpdir(), 'coffee-mutation-'))
  for (const file of candidateFiles) {
    await writeFile(
      join(directory, basename(file)),
      file === reducerFile ? source : gitShow(file),
    )
  }
  const nonce = Date.now()
  const protocol = await import(`${pathToFileURL(join(directory, 'p2pProtocol.ts')).href}?probe=${nonce}`)
  const reducers = await import(`${pathToFileURL(join(directory, 'p2pProtocolReducers.ts')).href}?probe=${nonce}`)
  return {
    apply: reducers.applyDomainEvent as Reducer,
    materialize: protocol.materializeProtocolBoard as Materialize,
    cleanup: () => rm(directory, { recursive: true, force: true }),
  }
}

async function followsContract(source: string) {
  const runtime = await load(source)
  try {
    const result = generatedMergeStateSpace(runtime.apply, runtime.materialize)
    return result.checks.find((check) => check.id === 'generated-transition-contract')?.pass === true
  } finally {
    await runtime.cleanup()
  }
}

const corrected = correctedReducer(gitShow(reducerFile))
const baselinePasses = await followsContract(corrected)
const results = []
for (const mutation of mutations(corrected)) {
  const passes = await followsContract(mutation.source)
  results.push({
    ...mutation,
    actual: passes ? 'survives' as const : 'detected' as const,
  })
}

const detected = results.filter((result) => result.actual === 'detected').length
const expectedMatches = results.every((result) => result.actual === result.expected)

const claim: ReviewClaim = {
  id: 'merge-frame-condition',
  statement: 'Merge changes only its declared state.',
  operation: 'cards.merged',
  owner: 'board.reducer',
  status: 'unknown',
  witness: { survivingMutation: 'timerEndAt = mergedAt' },
  evidence: [
    {
      kind: 'mutation',
      tool: 'in-memory reducer mutations',
      summary: `${detected}/${results.length} mutants detected; unrelated timer write survives.`,
    },
  ],
  assumptions: ['The mutation set represents material enablement and effect faults.'],
  unmodeled: ['A complete frame condition for unrelated board state'],
}

const report = `# Coffee merge mutation calibration

BASELINE
  corrected reducer follows current contract: ${baselinePasses ? 'yes' : 'no'}

MUTANTS
${results.map((result) =>
    `  ${result.actual === 'detected' ? 'DETECTED' : 'SURVIVED'} ${result.id}: ${result.description}`).join('\n')}

SCORE
  detected: ${detected}/${results.length}
  survivor: change-unrelated-timer

INTERPRETATION
  Existing properties cover merge enablement and intended writes.
  They do not state a frame condition for unrelated board state.

VERDICT
  ${baselinePasses && expectedMatches ? 'PASS' : 'FAIL'} mutation calibration exposes one stable missing obligation.`

console.log(json ? JSON.stringify(claim) : report)

if (!baselinePasses || !expectedMatches) process.exitCode = 1
