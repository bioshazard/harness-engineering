# Formalism-managed todo CLI

This greenfield probe realizes one approved product claim through the complete
contract hierarchy and into Bun TypeScript code.

```text
product
  -> capability
    -> operation
      -> module
        -> implementation
          -> code
```

The hierarchy is executable data in [`hierarchy.ts`](./hierarchy.ts). Each
capsule references shared policy and declares authority, stable obligations,
parent discharges, implementation freedom, required evidence, and local
exclusions.

## Product claim

> A single local user can record tasks, inspect them across CLI invocations,
> correct task text, and mark exactly one selected task complete.

Every task has a stable identity. An operation never changes an unrelated task.

## Run

```bash
bun run todo -- add "buy milk"
bun run todo -- rename 1 "buy oat milk"
bun run todo -- list
bun run todo -- done 1
```

Set `TODO_FILE` to select a state file.

```bash
TODO_FILE=/tmp/todos.json bun run todo -- list
```

## Verify

```bash
bun run typecheck
bun test
bun run check
```

`check`:

1. checks finite operation models;
2. exercises each CLI operation against isolated persistent state;
3. checks that filesystem authority remains in `TodoStore`;
4. binds code capsules to operation-specific source-symbol hashes;
5. composes receipts from code to the product claim; and
6. confirms that complete-all and rename-new-identity mutants are rejected.

It writes the inspectable receipt bundle to
[`receipts/latest.json`](./receipts/latest.json).

## Progressive correction

Each receipt includes policy and contract hashes, operation-specific
evidence-producer identity and hashes, discharged and unmet obligations, and
child receipt hashes. Evidence for an earlier contract becomes `unknown`.
Missing obligation coverage also becomes `unknown`.

Changing one contract invalidates its receipt and every ancestor. A simulated
rename-only symbol revision changes the rename path and its ancestors while
add, list, and complete receipts remain stable.

[`rename-progression.md`](./rename-progression.md) records one top-down change
through every hierarchy level and reflects on the receipt over-invalidation it
exposed.

## Boundary

The exhaustive checks cover a declared finite model of zero to three todos.
The CLI checks cover isolated local filesystem executions. The proof does not
cover concurrent users, external corruption, unavailable storage, or arbitrary
states outside the model.

This proves the hierarchy, delegation boundary, conformance traversal, and
receipt mechanics. It does not prove that an agent can always derive the right
hierarchy from conversation.
