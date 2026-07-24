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
