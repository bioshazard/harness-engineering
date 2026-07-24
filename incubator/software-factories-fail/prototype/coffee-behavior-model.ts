import { coffeeMergeIntent } from './coffee-merge-intent.ts'
import { generatedMergeStateSpace } from './coffee-merge-state-space.ts'

export type Card = {
  id: string
  content: string
  author: string
  createdAt: number
  updatedAt: number
  state?: 'pending' | 'active' | 'archived'
  deletedAt?: number
  mergedIntoId?: string
}

export type Vote = {
  cardId: string
  voterId: string
  value: number
  updatedAt: number
}

export type BoardState = {
  cards: Record<string, Card>
  votes: Record<string, Vote>
  clearedVotesAt?: number
  currentCardId?: string
  currentCardChangedAt?: number
  timerEndAt: number
  timerChangedAt?: number
}

export type DomainEvent = {
  id: string
  sessionId: string
  authorId: string
  authorSeq: number
  scope: 'room'
  type: string
  payload: Record<string, unknown>
}

export type SignedEvent = {
  event: DomainEvent
  authorKeyId: string
  signature: string
}

export type Reducer = (board: BoardState, event: DomainEvent) => BoardState
export type Materialize = (events: readonly SignedEvent[]) => BoardState

export type CheckResult = {
  id: string
  statement: string
  pass: boolean
}

export type ScenarioResult = {
  id: string
  title: string
  before: unknown
  event: unknown
  after: unknown
  checks: CheckResult[]
  witness?: unknown
}

const statement = (id: string) => {
  const condition = [...coffeeMergeIntent.preconditions, ...coffeeMergeIntent.postconditions]
    .find((item) => item.id === id)
  if (!condition) throw new Error(`Unknown condition: ${id}`)
  return condition.statement
}

const check = (id: string, pass: boolean): CheckResult => ({
  id,
  statement: statement(id),
  pass,
})

const initialBoard = (): BoardState => ({
  cards: {
    target: { id: 'target', content: 'Pinned', author: 'A', createdAt: 1, updatedAt: 1, state: 'pending' },
    'source-a': { id: 'source-a', content: 'First', author: 'B', createdAt: 2, updatedAt: 2, state: 'pending' },
    'source-b': { id: 'source-b', content: 'Second', author: 'C', createdAt: 3, updatedAt: 3, state: 'pending' },
  },
  votes: {
    'target:a': { cardId: 'target', voterId: 'a', value: 1, updatedAt: 4 },
    'source-a:a': { cardId: 'source-a', voterId: 'a', value: 2, updatedAt: 5 },
    'source-b:b': { cardId: 'source-b', voterId: 'b', value: 2, updatedAt: 6 },
  },
  timerEndAt: 0,
})

const mergeEvent = (): DomainEvent => ({
  id: 'a:4',
  sessionId: 'room',
  authorId: 'a',
  authorSeq: 4,
  scope: 'room',
  type: 'cards.merged',
  payload: {
    sourceCardIds: ['source-a', 'source-b'],
    targetCardId: 'target',
    mergedAt: 10,
  },
})

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`
  }
  return JSON.stringify(value)
}

function voteTotals(board: BoardState) {
  const totals: Record<string, number> = {}
  for (const vote of Object.values(board.votes)) {
    totals[vote.voterId] = (totals[vote.voterId] ?? 0) + vote.value
  }
  return totals
}

export function happyMerge(apply: Reducer): ScenarioResult {
  const before = initialBoard()
  const event = mergeEvent()
  const after = apply(before, event)
  const sources = [after.cards['source-a'], after.cards['source-b']]

  return {
    id: 'happy-merge',
    title: 'Merge two pending cards into one survivor',
    before,
    event,
    after,
    checks: [
      check('target-survives', Boolean(after.cards.target && !after.cards.target.deletedAt && !after.cards.target.mergedIntoId)),
      check('content-preserved', ['Pinned', 'First', 'Second'].every((part) => after.cards.target?.content.includes(part))),
      check('sources-tombstoned', sources.every((card) => card?.deletedAt === 10)),
      check('merge-lineage', sources.every((card) => card?.mergedIntoId === 'target')),
      check('votes-preserved', canonical(voteTotals(before)) === canonical(voteTotals(after))),
    ],
  }
}

export function staleUpdate(apply: Reducer): ScenarioResult {
  const merged = happyMerge(apply).after as BoardState
  const event: DomainEvent = {
    id: 'a:5',
    sessionId: 'room',
    authorId: 'a',
    authorSeq: 5,
    scope: 'room',
    type: 'card.updated',
    payload: {
      cardId: 'source-a',
      content: 'Stale resurrection',
      updatedAt: 11,
    },
  }
  const after = apply(merged, event)

  return {
    id: 'stale-update',
    title: 'Reject an update after a source card was merged',
    before: merged,
    event,
    after,
    checks: [
      check(
        'no-stale-resurrection',
        after.cards['source-a']?.content === 'First'
          && after.cards['source-a']?.mergedIntoId === 'target'
          && after.cards['source-a']?.deletedAt === 10,
      ),
    ],
  }
}

export function invalidMerges(apply: Reducer): ScenarioResult {
  const cases: { condition: string; name: string; board: BoardState; event: DomainEvent }[] = []
  const baseEvent = mergeEvent()

  cases.push({
    condition: 'sources-exist',
    name: 'missing source',
    board: initialBoard(),
    event: { ...baseEvent, payload: { ...baseEvent.payload, sourceCardIds: ['missing'] } },
  })
  cases.push({
    condition: 'target-exists',
    name: 'missing target',
    board: initialBoard(),
    event: { ...baseEvent, payload: { ...baseEvent.payload, targetCardId: 'missing' } },
  })
  cases.push({
    condition: 'cards-distinct',
    name: 'source equals target',
    board: initialBoard(),
    event: { ...baseEvent, payload: { ...baseEvent.payload, sourceCardIds: ['target'] } },
  })

  const active = initialBoard()
  active.cards['source-a'] = { ...active.cards['source-a'], state: 'active' }
  cases.push({ condition: 'cards-pending', name: 'active source', board: active, event: baseEvent })

  const deleted = initialBoard()
  deleted.cards['source-a'] = { ...deleted.cards['source-a'], deletedAt: 9 }
  cases.push({ condition: 'cards-live', name: 'deleted source', board: deleted, event: baseEvent })

  const results = cases.map((item) => ({
    ...item,
    after: apply(item.board, item.event),
  }))

  return {
    id: 'invalid-merges',
    title: 'Reject merges that violate declared preconditions',
    before: results.map(({ name, board }) => ({ name, board })),
    event: results.map(({ name, event }) => ({ name, event })),
    after: results.map(({ name, after }) => ({ name, after })),
    checks: results.map((item) => check(
      item.condition,
      canonical(item.board) === canonical(item.after),
    )),
  }
}

const signed = (event: DomainEvent): SignedEvent => ({
  event,
  authorKeyId: `${event.authorId}-key`,
  signature: 'probe',
})

export function concurrentMerge(materialize: Materialize): ScenarioResult {
  const events = [
    signed({ id: 'a:1', sessionId: 'room', authorId: 'a', authorSeq: 1, scope: 'room', type: 'card.created', payload: { cardId: 'source', content: 'Source', authorName: 'A', createdAt: 1 } }),
    signed({ id: 'a:2', sessionId: 'room', authorId: 'a', authorSeq: 2, scope: 'room', type: 'card.created', payload: { cardId: 'first', content: 'First', authorName: 'A', createdAt: 2 } }),
    signed({ id: 'a:3', sessionId: 'room', authorId: 'a', authorSeq: 3, scope: 'room', type: 'card.created', payload: { cardId: 'second', content: 'Second', authorName: 'A', createdAt: 3 } }),
    signed({ id: 'b:1', sessionId: 'room', authorId: 'b', authorSeq: 1, scope: 'room', type: 'cards.merged', payload: { sourceCardIds: ['source'], targetCardId: 'second', mergedAt: 4 } }),
    signed({ id: 'a:4', sessionId: 'room', authorId: 'a', authorSeq: 4, scope: 'room', type: 'cards.merged', payload: { sourceCardIds: ['source'], targetCardId: 'first', mergedAt: 4 } }),
    signed({ id: 'a:5', sessionId: 'room', authorId: 'a', authorSeq: 5, scope: 'room', type: 'card.updated', payload: { cardId: 'source', content: 'Stale resurrection', updatedAt: 5 } }),
  ]
  const forward = materialize(events)
  const reverse = materialize(events.slice().reverse())

  return {
    id: 'concurrent-merge',
    title: 'Converge concurrent merges and a later stale update',
    before: events,
    event: 'Replay the same event set in forward and reverse arrival order.',
    after: { forward, reverse },
    checks: [
      check('peer-convergence', canonical(forward) === canonical(reverse)),
      check(
        'no-stale-resurrection',
        forward.cards.source?.content === 'Source'
          && Boolean(forward.cards.source?.mergedIntoId),
      ),
    ],
  }
}

export function runScenarios(apply: Reducer, materialize: Materialize) {
  return [
    happyMerge(apply),
    staleUpdate(apply),
    invalidMerges(apply),
    concurrentMerge(materialize),
    generatedMergeStateSpace(apply, materialize),
  ]
}
