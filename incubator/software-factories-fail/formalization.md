# Theory Graphs

> Status: working model.

## Baseline theory

A baseline theory is a typed graph:

```text
T = (N, R, I, D, P)
```

- `N` is a set of typed nodes.
- `R` is a set of typed relations.
- `I` is a set of invariants.
- `D` is a set of state transitions.
- `P` records the source of each fact.

Useful node types include:

- module;
- interface;
- command;
- event;
- state field;
- transition;
- invariant;
- effect;
- symbol; and
- test.

Useful relation types include:

- owns;
- exposes;
- calls;
- emits;
- handles;
- reads;
- writes;
- requires;
- ensures;
- observes;
- verified by; and
- implemented by.

Every node and relation needs a stable identity. It also needs source evidence.
Stable identity makes a graph diff useful.

## Semantic state transition

For an event-based system:

```text
D: State x Event -> State
```

An invariant is a predicate:

```text
I: State -> boolean
```

A valid transition preserves each applicable invariant:

```text
I(state) and valid(event) implies I(D(state, event))
```

A transition record can contain:

```text
identity
owner
trigger
read set
write set
preconditions
postconditions
emitted events
external effects
```

## Sources of graph facts

Use three fact classes.

### Extracted facts

A deterministic TypeScript analyzer can extract:

- declarations;
- imports and exports;
- type references;
- call relationships;
- event variants;
- reducer dispatch;
- property reads and writes;
- test references; and
- source locations.

### Declared facts

Humans must usually declare:

- module purpose;
- conceptual ownership;
- domain invariants;
- intended postconditions;
- important future changes; and
- allowed propagation stop points.

An analyzer cannot recover these facts reliably from arbitrary source code.

### Computed facts

Graph operations can compute:

- module-map diffs;
- interface diffs;
- transition diffs;
- changed read and write sets;
- dependency closure;
- invariant ownership gaps;
- affected tests;
- propagation paths; and
- unexpected module changes.

## Theory diff

For two source revisions:

```text
T0 = extract(base)
T1 = extract(candidate)
diff = T1 - T0
```

A theory diff can show:

```diff
+ transition: merge existing cards
+ event: cards.merged
+ state field: mergedIntoId
~ interface: BoardSession.commands
~ invariant: removed cards cannot return
= module: replica
= module: transport
```

The unchanged modules are part of the design claim. They show where change
propagation must stop.

## Behavioral diff

For a bounded state space, compare two transition functions:

```text
changed = {(state, event) where D0(state, event) differs from D1(state, event)}
```

Each member of `changed` is a behavior witness.

Complete semantic comparison is not possible for arbitrary programs. A small
abstract model can still give useful deterministic evidence.

## Bounded state generation

A transition read set identifies relevant state. It does not identify the
useful finite values for that state.

For each read, declare:

```text
identity
state path
finite abstract values
default value
```

For example:

```text
read: card.deletedAt
values: absent, zero, positive
default: absent
```

The generator forms the Cartesian product of these dimensions. Executable
preconditions divide the result into valid and invalid transitions.

For a valid transition, check each postcondition. For an invalid transition,
check that authoritative state does not change.

The generator must also test state reachability. A raw type combination can
describe a state that no valid event sequence can produce.

## TypeScript implementation

Use TypeScript for the first probe.

- Use the TypeScript compiler API to extract source facts.
- Use discriminated unions for the graph schema.
- Use stable, sorted JSON for snapshots.
- Use a directed multi-graph when traversal needs justify a graph library.
- Export RDF only when another tool needs RDF.

RDF is useful for interchange and provenance. It is not necessary for the
first authoring format.

## Visual projections

Generate multiple views from one theory graph:

1. module ownership;
2. transition before and after;
3. change-propagation paths;
4. behavior witnesses; and
5. evidence links to source and tests.

Do not put the complete graph in one diagram.

## Use existing semantic machinery

The theory does not require one custom graph engine.

- A typed graph records modules, interfaces, ownership, reads, writes, and
  provenance.
- Alloy represents bounded structured state, predicates, and counterexamples.
- The real implementation confirms that a model witness survives translation.

The graph explains where a transition belongs. Alloy explains when predicates
disagree. Concrete replay explains whether the disagreement exists in the
program.

The Coffee Alloy probe keeps the human input small. The human declares that a
live card has no deletion timestamp. The TypeScript AST extracts an optional
numeric field and a bare truthiness guard. Alloy then finds `deletedAt = 0`
without a hand-written zero dimension.

## Assurance adapters

Do not require one engine to verify every artifact.

```text
fast-check  executes generated cases against TypeScript
Alloy       searches bounded relational structures
TLA+        searches temporal orderings
mutation    measures omissions in declared constraints
```

Each adapter emits a review claim:

```text
statement, scope, status, witness, evidence, assumptions, unmodeled
```

The human projection joins these claims to transition ownership and source
provenance. It must preserve `violated`, `supported`, and `unknown` as distinct
states.

No adapter result implies general implementation correctness:

```text
property test  sampled executions
Alloy          finite relational scope
TLA+           abstract temporal model
mutation       adequacy against selected faults
replay         one concrete correspondence witness
```

The formal review artifact is useful only when these limits remain inspectable.
Its final value must be tested with human reviewers.
