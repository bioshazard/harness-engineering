# React #18554 Human-Alignment Clamp Probe

## Question

Can ordinary product decisions be expanded into nested contracts, validators,
generated code, and a readable receipt without a human editing the formal
artifacts?

## Human input

[`human-session.json`](./human-session.json) captures three answers:

1. all stale cleanup finishes before any replacement starts;
2. every reachable effect is processed exactly once; and
3. original processed objects, not equivalent copies, are detached.

These are product decisions. They contain no contract, Petri-net, validator, or
implementation syntax.

## Machine expansion

[`generate.ts`](./generate.ts) compiles the answers into:

- a layered contract;
- a recursive contract hierarchy;
- a validator plan;
- an executable TypeScript candidate; and
- a generation manifest.

The prior bounded verifier checks the candidate independently of the generated
algorithm. [`run.ts`](./run.ts) then generates a JSON result and readable
decision-to-evidence receipt.

Generated files live in [`generated/`](./generated/). Freshness tests prove
that the formal inputs and candidate reproduce exactly from the human session;
editing them directly fails the test.

## Result

Three product answers generated five formal/code artifacts. The candidate and
a structurally different acceptable implementation are valid across all 341
bounded cases. Three semantic mutants are rejected and localized to the
answer-derived capsule responsible:

| Mutant | Capsule |
| --- | --- |
| retained original chain | original-object identity overlay |
| release/acquire interleaving | phase-coordination capability |
| skipped sibling | complete-effect-scope leaf |

The experiment demonstrates mechanical downward propagation and upward
evidence tracing. It does **not** demonstrate autonomous question discovery,
open-ended answer interpretation, or universal synthesis. The controlled
choice compiler, verifier, and React adapter remain handwritten reusable
infrastructure. The generated receipt reports their line cost explicitly; this
probe does not hide the large machinery-to-human-input ratio.

## Run

```sh
bun incubator/product-dsl-mining/experiments/react-18554-alignment/generate.ts
bun test incubator/product-dsl-mining/experiments/react-18554-alignment/test/
bun incubator/product-dsl-mining/experiments/react-18554-alignment/run.ts
```
