# React #18554 Generate-and-Check Probe

## Question

Can a layered product contract constrain an LLM-generated implementation and
independently reject plausible alternatives without prescribing source shape?

## Protocol

The target is
[`react/react#18554`](https://github.com/react/react/pull/18554), the next
passive-effect change after the mined React corpus.

The experiment read the pull request intent and base commit
`8cbce05be11f2375ca27bcd77b58253d29c84cad`. It inspected the base tree but
excluded the historical target diff until after:

1. [`contract.json`](./contract.json) was frozen;
2. [`candidate.ts`](./src/candidate.ts) was generated;
3. the validator accepted the candidate; and
4. the validator rejected the adversarial mutants.

The pull request body described the author's proposed loop. The experiment is
therefore diff-held-out, not author-approach-blinded.

## Contract

The contract layers are:

```text
product
  completed flush does not retain processed fibers

change
  release every stale effect
  -> acquire every replacement
  -> detach every processed effect

architecture
  root owns the batch
  scope is every reachable effect
  identity is the original effect object

implementation
  private algorithm unconstrained
  pure-kernel execution assumed
  ambient effects out of scope

evidence
  bounded exhaustive comparison
```

The executable seam is:

```text
validate(contract, candidate, evidence)
  -> valid | invalid | unknown
```

## Result

The validator exhausts 341 acyclic batches: zero through four effects, with
every effect independently having neither callback, release only, acquire
only, or both.

| Candidate | Verdict | Detected relation |
| --- | --- | --- |
| LLM two-pass/detach candidate | Valid | — |
| Reverse-within-phase alternative | Valid | — |
| Retained-chain mutant | Invalid | original chain detached |
| Per-effect interleaving mutant | Invalid | release before acquire |
| Dropped-sibling mutant | Invalid | exactly once |
| Candidate under added context-identity claim | Unknown | unsupported relation |

[`result.json`](./result.json) binds the exact contract and candidate hashes to
the verifier identity.

## Historical comparison

After evaluation, the historical diff was opened. React's accepted change
moved effect-chain traversal outside the feature-flag branch. It conditionally
kept legacy effect execution but unconditionally cleared each original
`nextEffect` link.

The generated candidate used a different private shape: collect the original
nodes, perform release and acquire passes, then detach them in a third pass.
Both realize the frozen relations in the bounded abstraction.

Another acceptable candidate reverses sibling order inside each phase. The
validator accepts it because the contract constrains phase order, not private
traversal order.

The target repository added no public test in this pull request. The executable
frame condition rejects the retained-chain mutant even though that mutant
produces the correct visible release/acquire trace.

## Boundary

This is a tracer bullet, not proof that the React patch is universally valid.

- The validator covers a restricted pure kernel, not a complete React build.
- The adapter from React fibers to the kernel is an analyst model, not a
  verified refinement.
- The same agent authored the contract, candidate, mutants, and verifier.
- The pull request body exposed the historical author's algorithm.
- The finite claim excludes cycles, scheduler behavior, errors, profiling,
  re-entrancy, and external memory measurement.
- Ambient filesystem, network, and process effects are outside this validator;
  a sandbox or effect projection must govern them in a wider contract.
- Hash binding records identity but does not provide protected authority.

The probe establishes that mined relations can drive generation and reject
semantic mutants. The next probe must separate contract author, generator, and
verifier and validate an actual repository patch through a pinned adapter.

## Run

```sh
bun test incubator/product-dsl-mining/experiments/react-18554/test/
bun incubator/product-dsl-mining/experiments/react-18554/run.ts
```
