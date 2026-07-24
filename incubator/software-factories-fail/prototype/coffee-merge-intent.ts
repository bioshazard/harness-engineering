export type ChangeIntent = {
  id: string
  purpose: string
  transitionOwner: string
  expectedChangedModules: string[]
  expectedUnchangedModules: string[]
  preconditions: Condition[]
  postconditions: Condition[]
}

export type Condition = {
  id: string
  statement: string
}

export const coffeeMergeIntent: ChangeIntent = {
  id: 'coffee.merge-existing-cards',
  purpose: 'Merge one or more existing pending cards into one surviving card.',
  transitionOwner: 'board.reducer',
  expectedChangedModules: [
    'board.interaction',
    'board.presentation',
    'board.session',
    'board.protocol',
    'board.reducer',
  ],
  expectedUnchangedModules: [
    'board.projection',
    'board.replica',
    'board.transport',
  ],
  preconditions: [
    { id: 'sources-exist', statement: 'Each source card exists.' },
    { id: 'target-exists', statement: 'The target card exists.' },
    { id: 'cards-distinct', statement: 'Each source card differs from the target card.' },
    { id: 'sources-unique', statement: 'Each source card appears once.' },
    { id: 'cards-pending', statement: 'Each card is pending.' },
    { id: 'cards-live', statement: 'No card is deleted or already merged.' },
  ],
  postconditions: [
    { id: 'target-survives', statement: 'The target card survives.' },
    { id: 'content-preserved', statement: 'The target content contains all source content.' },
    { id: 'sources-tombstoned', statement: 'Each source card becomes a tombstone.' },
    { id: 'merge-lineage', statement: 'Each source card identifies the target card.' },
    { id: 'votes-preserved', statement: 'Votes move to the target without changing each voter total.' },
    { id: 'unrelated-state-preserved', statement: 'Merge does not change unrelated board control state.' },
    { id: 'no-stale-resurrection', statement: 'A stale event cannot restore a merged source card.' },
    { id: 'peer-convergence', statement: 'All peers compute the same board state.' },
  ],
}
