import {
  enumerateStateSpace,
  smallestAssignment,
  type Assignment,
  type Dimension,
} from './bounded-state-space.ts'
import {
  type BoardState,
  type CheckResult,
  type DomainEvent,
  type Materialize,
  type Reducer,
  type ScenarioResult,
  type SignedEvent,
} from './coffee-behavior-model.ts'
import { coffeeMergeIntent } from './coffee-merge-intent.ts'

export const mergeReadSet = [
  'event.payload.sourceCardIds',
  'event.payload.targetCardId',
  'board.cards[sourceCardIds].state',
  'board.cards[sourceCardIds].deletedAt',
  'board.cards[sourceCardIds].mergedIntoId',
  'board.cards[targetCardId].state',
  'board.cards[targetCardId].deletedAt',
  'board.cards[targetCardId].mergedIntoId',
  'board.votes[sourceCardIds]',
  'board.votes[targetCardId]',
] as const

export const mergeDimensions: Dimension[] = [
  { id: 'sources-exist', read: 'board.cards[sourceCardIds]', values: ['yes', 'no'], default: 'yes' },
  { id: 'target-exists', read: 'board.cards[targetCardId]', values: ['yes', 'no'], default: 'yes' },
  { id: 'source-target', read: 'event.payload.sourceCardIds,targetCardId', values: ['distinct', 'same'], default: 'distinct' },
  { id: 'source-set', read: 'event.payload.sourceCardIds', values: ['unique', 'duplicate'], default: 'unique' },
  { id: 'source-state', read: 'board.cards[sourceCardIds].state', values: ['implicit-pending', 'pending', 'active', 'archived'], default: 'pending' },
  { id: 'target-state', read: 'board.cards[targetCardId].state', values: ['implicit-pending', 'pending', 'active', 'archived'], default: 'pending' },
  { id: 'source-life', read: 'board.cards[sourceCardIds].deletedAt,mergedIntoId', values: ['live', 'deleted-zero', 'deleted-positive', 'merged'], default: 'live' },
  { id: 'target-life', read: 'board.cards[targetCardId].deletedAt,mergedIntoId', values: ['live', 'deleted-zero', 'deleted-positive', 'merged'], default: 'live' },
  { id: 'votes', read: 'board.votes', values: ['none', 'target-only', 'source-only', 'split'], default: 'split' },
]

type GeneratedCase = {
  assignment: Assignment
  before: BoardState
  event: DomainEvent
  after: BoardState
  preconditions: Record<string, boolean>
  failures: string[]
}

function card(id: string, content: string, createdAt: number) {
  return {
    id,
    content,
    author: id,
    createdAt,
    updatedAt: createdAt,
    state: 'pending' as const,
  }
}

function applyState(cardValue: BoardState['cards'][string], value: string) {
  const state = value === 'implicit-pending' ? undefined : value as 'pending' | 'active' | 'archived'
  return { ...cardValue, state }
}

function applyLife(cardValue: BoardState['cards'][string], value: string) {
  if (value === 'deleted-zero') return { ...cardValue, deletedAt: 0 }
  if (value === 'deleted-positive') return { ...cardValue, deletedAt: 9 }
  if (value === 'merged') return { ...cardValue, deletedAt: 9, mergedIntoId: 'other' }
  return cardValue
}

function materialize(assignment: Assignment) {
  const board: BoardState = {
    cards: {
      target: card('target', 'Target', 1),
      'source-a': card('source-a', 'Source A', 2),
      'source-b': card('source-b', 'Source B', 3),
    },
    votes: {},
    timerEndAt: 0,
  }

  board.cards['source-a'] = applyLife(
    applyState(board.cards['source-a'], assignment['source-state']),
    assignment['source-life'],
  )
  board.cards['source-b'] = applyLife(
    applyState(board.cards['source-b'], assignment['source-state']),
    assignment['source-life'],
  )
  board.cards.target = applyLife(
    applyState(board.cards.target, assignment['target-state']),
    assignment['target-life'],
  )

  if (assignment.votes === 'target-only' || assignment.votes === 'split') {
    board.votes['target:a'] = { cardId: 'target', voterId: 'a', value: 1, updatedAt: 4 }
  }
  if (assignment.votes === 'source-only' || assignment.votes === 'split') {
    board.votes['source-a:a'] = { cardId: 'source-a', voterId: 'a', value: 2, updatedAt: 5 }
    board.votes['source-b:b'] = { cardId: 'source-b', voterId: 'b', value: 2, updatedAt: 6 }
  }

  if (assignment['sources-exist'] === 'no') delete board.cards['source-a']
  if (assignment['target-exists'] === 'no') delete board.cards.target

  let sourceCardIds = assignment['source-set'] === 'duplicate'
    ? ['source-a', 'source-a']
    : ['source-a', 'source-b']
  if (assignment['source-target'] === 'same') sourceCardIds = ['source-a', 'target']

  const event: DomainEvent = {
    id: 'a:4',
    sessionId: 'room',
    authorId: 'a',
    authorSeq: 4,
    scope: 'room',
    type: 'cards.merged',
    payload: { sourceCardIds, targetCardId: 'target', mergedAt: 10 },
  }

  return { board, event }
}

function sourceIds(event: DomainEvent) {
  return event.payload.sourceCardIds as string[]
}

function targetId(event: DomainEvent) {
  return event.payload.targetCardId as string
}

function preconditions(board: BoardState, event: DomainEvent) {
  const sources = sourceIds(event)
  const target = targetId(event)
  const sourceCards = sources.map((id) => board.cards[id])
  const targetCard = board.cards[target]
  return {
    'sources-exist': sourceCards.every(Boolean),
    'target-exists': Boolean(targetCard),
    'cards-distinct': !sources.includes(target),
    'sources-unique': new Set(sources).size === sources.length,
    'cards-pending': [...sourceCards, targetCard]
      .filter(Boolean)
      .every((item) => item!.state === undefined || item!.state === 'pending'),
    'cards-live': [...sourceCards, targetCard]
      .filter(Boolean)
      .every((item) => item!.deletedAt === undefined && item!.mergedIntoId === undefined),
  }
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`
  }
  return JSON.stringify(value)
}

function totals(board: BoardState) {
  const result: Record<string, number> = {}
  for (const vote of Object.values(board.votes)) {
    result[vote.voterId] = (result[vote.voterId] ?? 0) + vote.value
  }
  return result
}

function controlState(board: BoardState) {
  return {
    clearedVotesAt: board.clearedVotesAt,
    currentCardChangedAt: board.currentCardChangedAt,
    currentCardId: board.currentCardId,
    timerChangedAt: board.timerChangedAt,
    timerEndAt: board.timerEndAt,
  }
}

function validPostconditionFailures(before: BoardState, event: DomainEvent, after: BoardState) {
  const sources = sourceIds(event)
  const target = targetId(event)
  const failures: string[] = []
  if (!after.cards[target] || after.cards[target].deletedAt || after.cards[target].mergedIntoId) failures.push('target-survives')
  const expectedContent = [before.cards[target]?.content, ...sources.map((id) => before.cards[id]?.content)]
  if (!expectedContent.every((content) => content && after.cards[target]?.content.includes(content))) failures.push('content-preserved')
  if (!sources.every((id) => after.cards[id]?.deletedAt === 10)) failures.push('sources-tombstoned')
  if (!sources.every((id) => after.cards[id]?.mergedIntoId === target)) failures.push('merge-lineage')
  const sourceSet = new Set(sources)
  const sourceVotesRemain = Object.values(after.votes).some((vote) => sourceSet.has(vote.cardId))
  if (sourceVotesRemain || canonical(totals(before)) !== canonical(totals(after))) failures.push('votes-preserved')
  if (canonical(controlState(before)) !== canonical(controlState(after))) failures.push('unrelated-state-preserved')
  return failures
}

function generatedCase(apply: Reducer, assignment: Assignment): GeneratedCase {
  const { board: before, event } = materialize(assignment)
  const truth = preconditions(before, event)
  const valid = Object.values(truth).every(Boolean)
  const after = apply(before, event)
  const failures = valid
    ? validPostconditionFailures(before, event, after)
    : canonical(before) === canonical(after) ? [] : ['invalid-transition-changed-state']
  return { assignment, before, event, after, preconditions: truth, failures }
}

const signed = (event: DomainEvent): SignedEvent => ({
  event,
  authorKeyId: `${event.authorId}-key`,
  signature: 'probe',
})

function zeroDeletionReachability(materialize: Materialize) {
  const prefix = [
    signed({ id: 'a:1', sessionId: 'room', authorId: 'a', authorSeq: 1, scope: 'room', type: 'card.created', payload: { cardId: 'target', content: 'Target', authorName: 'A', createdAt: 0 } }),
    signed({ id: 'a:2', sessionId: 'room', authorId: 'a', authorSeq: 2, scope: 'room', type: 'card.created', payload: { cardId: 'source-a', content: 'Source A', authorName: 'A', createdAt: 0 } }),
    signed({ id: 'a:3', sessionId: 'room', authorId: 'a', authorSeq: 3, scope: 'room', type: 'card.created', payload: { cardId: 'source-b', content: 'Source B', authorName: 'A', createdAt: 0 } }),
    signed({ id: 'a:4', sessionId: 'room', authorId: 'a', authorSeq: 4, scope: 'room', type: 'card.deleted', payload: { cardId: 'source-a', deletedAt: 0 } }),
    signed({ id: 'a:5', sessionId: 'room', authorId: 'a', authorSeq: 5, scope: 'room', type: 'card.deleted', payload: { cardId: 'source-b', deletedAt: 0 } }),
  ]
  const merge = signed({
    id: 'a:6',
    sessionId: 'room',
    authorId: 'a',
    authorSeq: 6,
    scope: 'room',
    type: 'cards.merged',
    payload: { sourceCardIds: ['source-a', 'source-b'], targetCardId: 'target', mergedAt: 10 },
  })
  const before = materialize(prefix)
  const after = materialize([...prefix, merge])
  return {
    events: [...prefix, merge],
    before,
    after,
    zeroDeletionStateReached: before.cards['source-a']?.deletedAt === 0
      && before.cards['source-b']?.deletedAt === 0,
    invalidMergeChangedState: canonical(before) !== canonical(after),
  }
}

export function generatedMergeStateSpace(apply: Reducer, materialize: Materialize): ScenarioResult {
  const cases = enumerateStateSpace(mergeDimensions).map((assignment) => generatedCase(apply, assignment))
  const validCases = cases.filter((item) => Object.values(item.preconditions).every(Boolean))
  const invalidCases = cases.length - validCases.length
  const failures = cases.filter((item) => item.failures.length > 0)
  const smallest = smallestAssignment(mergeDimensions, failures)
  const reachabilityWitness = failures.length > 0 ? zeroDeletionReachability(materialize) : undefined
  const conditionCoverage = Object.fromEntries(coffeeMergeIntent.preconditions.map((condition) => {
    const values = cases.map((item) => item.preconditions[condition.id])
    return [condition.id, { true: values.filter(Boolean).length, false: values.filter((value) => !value).length }]
  }))

  const checks: CheckResult[] = [
    {
      id: 'generated-precondition-coverage',
      statement: 'Each declared precondition is both true and false in the generated state space.',
      pass: Object.values(conditionCoverage).every((counts) => counts.true > 0 && counts.false > 0),
    },
    {
      id: 'generated-transition-contract',
      statement: 'Every generated case follows the declared merge contract.',
      pass: failures.length === 0,
    },
  ]

  return {
    id: 'generated-state-space',
    title: 'Generate bounded cases from merge reads and preconditions',
    before: {
      readSet: mergeReadSet,
      dimensions: mergeDimensions,
    },
    event: {
      generatedCases: cases.length,
      validCases: validCases.length,
      invalidCases,
      conditionCoverage,
    },
    after: {
      failures: failures.length,
      reachabilityWitness,
      smallestFailure: smallest && {
        assignment: smallest.assignment,
        failedConditions: smallest.failures,
        preconditions: smallest.preconditions,
        before: smallest.before,
        event: smallest.event,
        after: smallest.after,
      },
    },
    checks,
    witness: smallest && {
      assignment: smallest.assignment,
      failedConditions: smallest.failures,
      preconditions: smallest.preconditions,
      before: smallest.before,
      event: smallest.event,
      after: smallest.after,
      reachabilityWitness,
    },
  }
}
