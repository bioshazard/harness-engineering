# Coffee theory-diff prototype

> PROTOTYPE. Delete or replace this code after it answers the question.

## Question

Can a small TypeScript tool produce a useful design diff without an LLM?

The probe combines:

- source facts from the TypeScript AST;
- an explicit existing-card-merge intent; and
- the Git diff between Coffee `master` and the existing merge branch.

The probe extracts:

- `BoardCommands`;
- P2P domain events;
- `ProtocolCard` state fields;
- reducer dispatch;
- command-to-event publication; and
- changed modules.

It does not infer invariants from implementation code. The change-intent file
declares those invariants.

## Run

From the workshop root:

```bash
bun incubator/software-factories-fail/prototype/coffee-theory-diff.ts \
  tmp/coffee-instant \
  master \
  origin/codex/187-merge-existing-cards
```

The command prints a Markdown theory diff.

Type-check the prototype:

```bash
bunx tsc -p incubator/software-factories-fail/prototype/tsconfig.json
```

## Behavior probe

Run the bounded behavior witnesses:

```bash
bun incubator/software-factories-fail/prototype/coffee-behavior-probe.ts --all
```

Run the interactive terminal:

```bash
bun incubator/software-factories-fail/prototype/coffee-behavior-probe.ts
```

The behavior probe loads the real reducer from the candidate Git revision. It
does not copy or reimplement merge behavior.

The final scenario derives a bounded state space from:

- the declared transition read set;
- finite values for each read;
- executable preconditions; and
- executable postconditions.

It currently generates 16,384 cases. A contract failure makes batch mode exit
with a nonzero status and prints the smallest witness.

## Alloy semantic witness

Run the end-to-end PR witness:

```bash
bun incubator/software-factories-fail/prototype/coffee-alloy-witness.ts
```

The probe:

1. reads Coffee base and candidate revisions;
2. extracts optional numeric fields and bare truthiness guards with the
   TypeScript AST;
3. generates a narrow candidate predicate;
4. asks Alloy for a disagreement with the human-written merge intent; and
5. replays the Alloy witness through Coffee's real candidate reducer.

The command downloads the pinned Alloy 6.2.0 distribution JAR to `tmp/` when
needed and verifies its SHA-256 digest.

The human-written Alloy model only states that a card is live when it has no
deletion timestamp. It does not name zero. The generated candidate model
derives `absent | zero | nonzero` from `deletedAt?: number` and JavaScript
truthiness.

The command also constructs a corrected in-memory control that uses
`deletedAt !== undefined`. The same intent reports a disagreement for the
candidate and no disagreement for the corrected control. Both variants replay
through the real reducer module.

## Implementation-native property witness

Run the same human property through fast-check:

```bash
bun incubator/software-factories-fail/prototype/coffee-fast-check-witness.ts
```

This probe does not translate the reducer to Alloy. It generates valid event
traces and executes Coffee's real materializer. It reports the same
`deletedAt=0` witness and passes against the corrected in-memory control.

## Mutation calibration

Run the fixed contract against corrected in-memory reducer mutants:

```bash
bun incubator/software-factories-fail/prototype/coffee-mutation-calibration.ts
```

The first calibration detected seven enablement and intended-write mutations.
An unrelated timer mutation exposed a missing frame condition. After that
condition became explicit, the unchanged calibration detects all eight
mutants.

## Relational lineage probe

Run the Alloy lineage model and concrete replay:

```bash
bun incubator/software-factories-fail/prototype/coffee-alloy-lineage.ts
```

Alloy finds that a weak target precondition can close a two-card lineage cycle.
It finds no counterexample for the strict precondition within four cards. The
same two-merge trace is acyclic in Coffee's candidate reducer and cyclic in an
in-memory weakened reducer.

## Temporal convergence probe

Run the TLA+/TLC model and concrete Coffee replay:

```bash
bun incubator/software-factories-fail/prototype/coffee-tla-convergence.ts
```

TLC finds peer arrival orders that diverge under direct reduction and finds no
convergence counterexample for canonical ordering. The same orders diverge
through Coffee's reducer and converge through its event materializer.

## Semantic review projection

Run all evidence adapters and render one review:

```bash
bun incubator/software-factories-fail/prototype/coffee-semantic-review.ts
```

Each adapter emits the same `ReviewClaim` interface. The projection preserves
the difference between violated, supported, and unknown claims. It also lists
the assumptions and unmodeled surface behind the verdict.
