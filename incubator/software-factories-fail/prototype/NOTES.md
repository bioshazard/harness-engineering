# Coffee probe notes

## Question

Can a small TypeScript tool produce a useful design diff without an LLM?

## First result

Yes, for structural theory facts.

The probe compared Coffee `master` with
`origin/codex/187-merge-existing-cards`.

It extracted this interface and protocol change:

```diff
+ command mergeCards(targetId, sourceIds)
- command mergeIntoCard(id, content)
~ command addCard(content, mergeSourceIds?)

+ event card.merged
+ event cards.merged
+ state field ProtocolCard.mergedIntoId
+ transition card.merged
+ transition cards.merged
```

It also extracted command-to-event and reducer-to-event relations.

The declared propagation prediction matched the implementation:

```text
changed
  board.interaction
  board.presentation
  board.session
  board.protocol
  board.reducer

unchanged
  board.projection
  board.replica
  board.transport
```

No changed file was outside the declared module map.

## What the result means

The TypeScript AST can supply a useful structural theory diff.

The explicit change intent still supplies:

- transition ownership;
- preconditions;
- postconditions; and
- expected propagation stop points.

The probe does not yet prove that the reducer implements these declarations.

## Behavior-probe result

Yes.

The behavior probe loaded the real reducer from the candidate Git revision. It
did not copy the merge implementation.

It checked these cases:

- two pending source cards merge into one target;
- target content contains all source content;
- each source becomes a tombstone;
- each source records merge lineage;
- each voter total remains constant;
- an update cannot restore a merged source;
- invalid merges leave state unchanged; and
- forward and reverse replay of concurrent merges produce equal state.

All declared conditions passed.

The result is deterministic. It does not use an LLM.

## Limit

The probe checks one bounded state model. It does not prove:

- semantic equivalence for arbitrary programs;
- correctness for all card and vote counts;
- signature and sequence admission;
- WebRTC delivery; or
- user-interface behavior.

The useful result is narrower:

> A declared semantic transition can compile into executable behavior witnesses
> against the real implementation.

## Next question

Can the probe derive a bounded state space from transition read sets and
preconditions, instead of using hand-written scenarios?
