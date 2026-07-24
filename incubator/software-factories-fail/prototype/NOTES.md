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

## Generated-state result

Partly.

The read set identifies relevant state. It does not select useful finite
values. The probe now declares nine finite dimensions for the merge transition.
The generic generator forms their Cartesian product.

The generated state space contains:

- 16,384 cases;
- 16 valid merge cases;
- 16,368 invalid merge cases; and
- true and false coverage for each declared precondition.

The generator found 48 contract failures.

The smallest failure has this state:

```text
source cards
  state: pending
  deletedAt: 0

target card
  state: pending
  deletedAt: absent
```

The merge reducer treats `deletedAt: 0` as false. It merges the deleted source
cards and replaces their deletion timestamps.

This state is reachable through the real event materializer:

```text
card.created at 0
card.deleted at 0
cards.merged at 10
```

The protocol validators accept finite zero timestamps. The counterexample is
therefore not only a raw type combination.

## Answer

A read set and finite abstractions can generate bounded behavior cases without
an LLM.

A human still selects the abstraction. This selection matters. The
`absent/zero/positive` timestamp abstraction found a failure that the
hand-written cases missed.

The generator must combine three things:

1. transition reads;
2. declared finite abstractions; and
3. reachability through authoritative transitions.

## New next question

Can the TypeScript analyzer derive the reducer read set and produce an explicit
list of state dimensions that still need human abstraction?

## Alloy vertical-slice result

Yes, for one narrow predicate.

The probe uses existing machinery:

- the TypeScript AST finds `deletedAt?: number`;
- the AST finds bare `target.deletedAt` and `source.deletedAt` guards;
- JavaScript truthiness gives `absent | zero | nonzero`;
- Alloy searches for a disagreement with the declared meaning of `live`; and
- Coffee's real reducer replays the Alloy instance.

The human-written model states:

```text
A card is live iff it has no deletion timestamp.
Deleted cards cannot participate in merge.
```

It does not name zero.

Alloy returns:

```text
source.deletedAt = 0
```

The probe then replays:

```text
card.created(target, createdAt=0)
card.created(source, createdAt=0)
card.deleted(source, deletedAt=0)
cards.merged(source, target, mergedAt=10)
```

Every event passes the candidate protocol validator. The materializer reaches
the Alloy state. The candidate reducer changes the board and merges the deleted
source.

The useful division is:

```text
human     domain meaning and invariant
AST       implementation predicate and source provenance
Alloy     bounded disagreement witness
reducer   concrete confirmation
```

## Alloy slice limits

The AST translator supports one pattern: a bare truthiness guard over an
optional numeric property. It is not a JavaScript-to-Alloy compiler.

The Alloy model covers the lifecycle precondition, not the full merge reducer.
The replay checks protocol event validators and materialization. It does not
check signatures, author admission, or network delivery.

The result supports the proposed review artifact. It does not yet support a
general theory graph.

## Next question

Can the same intent model classify both implementations?

```text
candidate truthiness guard       SAT disagreement
explicit undefined comparison   UNSAT disagreement
```

This would test whether the adapter represents predicate semantics instead of
encoding this one failure.

## Paired-control result

Yes.

The same intent model classifies two implementations:

```text
target.deletedAt                 SAT   real invalid transition changes state
target.deletedAt !== undefined   UNSAT real invalid transition is unchanged
```

The adapter recognizes both guard forms. It translates their JavaScript
semantics into Alloy predicates. The corrected control is made in memory. The
Coffee checkout is not changed.

This result is stronger than recognizing one failing line. The next limit is
composition: can the adapter account for every merge precondition and expose
conditions that it cannot translate?

## Implementation-native property result

fast-check finds the same witness without translating TypeScript semantics to
Alloy:

```text
property        Deleted cards cannot participate in merge.
counterexample  deletedAt=0
candidate       fails
corrected       passes 100 generated cases
```

The first generator was wrong. It used a fixed merge timestamp. For deletion
timestamps later than that value, Coffee correctly sorted merge before delete.
The corrected implementation then failed the malformed property.

The generator now makes the temporal precondition explicit:

```text
mergedAt = deletedAt + 1
```

This is evidence for two conclusions:

1. property testing is a lower-cost implementation checker for this reducer;
2. generated evidence must report its reachability and ordering assumptions.

Alloy still adds an explanation of why the source predicate differs from the
intent. fast-check provides stronger direct evidence about the TypeScript
implementation.

## Mutation-calibration result

The stable merge contract detects seven of eight corrected-reducer mutants:

```text
detected  duplicate sources
detected  target included as source
detected  active source
detected  missing tombstone
detected  missing lineage
detected  missing content
detected  missing vote movement
survived  unrelated timer change
```

The survivor is informative. The contract states intended writes but not a
frame condition. A valid merge can change `timerEndAt` without violating any
current postcondition.

The next semantic transition representation must include both:

```text
write set       fields allowed to change
frame condition fields that must remain equal
```

Mutation testing is therefore not another correctness oracle. It measures the
leverage and omissions of the declared oracle.

## Relational Alloy result

Alloy earns a distinct role for bounded relational structure.

The lineage model asks whether adding one `source -> target` relation preserves
acyclicity.

```text
weak precondition    source is live
strict precondition  source and target are live
```

Alloy finds:

```text
pre   target -> source
step  source -> target
post  two-card cycle
```

The weak predicate is satisfiable. The strict predicate has no counterexample
within four cards.

Concrete replay confirms the correspondence:

```text
candidate reducer          no cycle
weakened target checks     source <-> target
```

This is different from the first Alloy bridge. Alloy is not translating a
JavaScript predicate. It searches arbitrary bounded lineage relations and
produces a structural witness. The reducer replay remains necessary.

## Temporal TLA+ result

TLA+ earns the temporal-ordering role.

The model lets two peers receive the same merge and update events in arbitrary
orders. TLC finds:

```text
peer a  merge -> update
peer b  update -> merge
```

Direct arrival-order reduction diverges:

```text
peer a target  Target + Original
peer b target  Target + Stale
```

Canonical event-time replay converges on `Target + Original`. Coffee's real
direct reducer and materializer reproduce both abstract results.

The released TLC 1.7.4 CLI does not contain the `-dumpTrace` option documented
on the current development branch. The adapter parses the small textual error
trace. Concrete replay prevents that parser from being treated as correctness
evidence by itself.

The tool roles are now empirically different:

```text
fast-check  implementation-native input and trace generation
Alloy       bounded relational structure
TLA+        temporal ordering and convergence
```

## Shared review projection result

Three distinct evidence adapters and mutation calibration now emit one small
`ReviewClaim` interface:

```text
statement
operation
owner
status
witness
evidence
assumptions
unmodeled
```

The Coffee projection reports:

```text
VIOLATED  cards-live
UNKNOWN   merge-frame-condition
SUPPORTED merge-lineage-acyclic
SUPPORTED peer-convergence
```

It concludes `DO NOT MERGE`. This is not an aggregate confidence score. One
concrete violation remains a violation even when other bounded claims have
support.

The shared seam was extracted only after fast-check, Alloy, TLA+, and mutation
calibration produced different evidence. The tools share an output claim, not
one semantic implementation.

## Frame-condition promotion result

The mutation survivor became an explicit postcondition:

```text
Merge does not change unrelated board control state.
```

The state-space checker compares:

```text
clearedVotesAt
currentCardChangedAt
currentCardId
timerChangedAt
timerEndAt
```

The unchanged timer mutant is now detected. Mutation calibration moves from
seven of eight to eight of eight.

The shared review claim therefore moves:

```text
UNKNOWN merge-frame-condition
    to
SUPPORTED merge-frame-condition
```

This demonstrates the intended review loop:

```text
unknown surface
→ explicit human obligation
→ executable check
→ calibrated evidence
```

## Current boundary

The probes do not establish general refinement between Coffee and the formal
models.

- fast-check samples one generated input domain;
- Alloy checks finite card scopes;
- TLA+ abstracts merge and update outcomes;
- mutation calibration uses a curated mutation set; and
- concrete replay confirms exhibited witnesses, not every modeled behavior.

The shared review must keep these assumptions visible. It must not collapse
them into a confidence score.

## Next experiment requires humans

The remaining question is the original one:

> Does the semantic projection improve human PR judgment?

Prepare two review packets for the same change:

```text
A  ordinary file and line diff
B  ordinary diff plus semantic review projection
```

Ask reviewers to identify:

1. the changed operation and owner;
2. its enablement conditions;
3. intended and forbidden state changes;
4. the concrete defect;
5. unmodeled risk; and
6. a merge decision.

Measure correctness, time, confidence calibration, and questions asked. Tool
success alone cannot answer this question.
