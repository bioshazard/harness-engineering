# Contract-managed todo CLI

Greenfield Bun TypeScript probe of the complete contract DAG.

```text
product -> capability -> operations -> modules -> implementations -> code
                                                        \-> shared persistence
```

[`hierarchy.ts`](./hierarchy.ts) declares obligations as typed projections.
This probe realizes state-transition, interface, source-graph, and
human-approval shapes. The realizations are TypeScript; another contract can
use TLA+, Alloy, OpenAPI, or another suitable adapter for the same meta-shapes.

## Run

```bash
bun run todo -- add "buy milk"
bun run todo -- rename 1 "buy oat milk"
bun run todo -- list
bun run todo -- done 1
```

## Verify

```bash
bun run typecheck
bun test
bun run check
```

The pure verifier in [`contract.ts`](./contract.ts) checks:

- operator-approved frontier contracts and bounded descendant grants;
- the pinned verifier and evidence producers;
- exact obligation, projection, adapter, and assurance matches;
- current source-realization hashes;
- current environment and observed effect authority;
- all DAG dependencies; and
- distinct `supported`, `violated`, `unknown`, and `out_of_scope` results.

[`conformance.ts`](./conformance.ts) is an untrusted evidence generator. It
enumerates bounded operation models, runs persistent CLI checks, inspects the
effect boundary, and hashes each declared file plus recursive relative imports.
It cannot select which obligations its results satisfy.

[`authority-lock.json`](./authority-lock.json) pins product, capability, and
operation contracts. It delegates module-through-code realization with local
filesystem authority. In a real repository, the agent that edits product code
must not control this lock.

[`delegation-crucible.md`](./delegation-crucible.md) demonstrates raising the
frontier to capability after adding a composed lifecycle oracle. Raising it to
product is rejected because product has no executable outcome oracle.

## Adversarial properties

Tests demonstrate:

- prose cannot relabel normative projections;
- projection changes stale evidence and approval;
- descendants cannot self-discharge parents;
- required evidence and assurance are enforced;
- untrusted producers and verifier revisions become `unknown`;
- `out_of_scope` propagates distinctly; and
- stale dispatch evidence is detected while operation receipts remain local.
- environment drift and novel network authority retract delegation.

The receipt means **supported relative to the governed contract**. It does not
prove that humans encoded every relevant concern. The finite transition models
cover zero to three todos; concurrency, corruption, and larger states remain
excluded.
