# Findings So Far

## Evidence base

Three historical corpora were studied:

| Corpus | Discovery | Validation | Compression success |
| --- | ---: | ---: | ---: |
| urllib3 redirects and retries | 10 | 5 | 4/5 |
| Starlette application lifespan | 10 | 5 | 3/5 |
| React passive effects | 10 | 5 | 4/5 |

Each study used merged pull requests from before common AI-assisted
development. Discovery and validation sets were chronological. The studies
preserve selection rules, normalized annotations, candidate grammars,
validation results, and reproducible collection and reconstruction methods.

The corpora are independent. The annotator is the same. These results test
cross-domain transfer, not inter-annotator agreement.

## Main finding

Software history contains recurring product-change dimensions. They can predict
useful validation obligations.

The strongest cross-domain dimensions are:

- relocate authority;
- change an accepted signal or trigger;
- constrain or reject a transition;
- preserve an invariant;
- expose distinct success and failure outcomes; and
- separate semantic, architectural, implementation, and evidence-only changes.

Authority relocation is the clearest repeated production:

```text
urllib3:
  redirect handling
  ConnectionPool -> PoolManager

Starlette:
  lifespan handling
  application/middleware -> Router
```

A correct authority move predicts:

- behavior parity at the public boundary;
- absence of the operation in the old owner; and
- boundary-specific evidence at the new owner.

## Lifecycle finding

The Starlette corpus supports a narrower lifecycle structure:

```text
setup complete
  -> active interval
  -> teardown complete
```

Each phase has an explicit outcome:

```text
complete | failed
```

React independently adds a replacement form:

```text
release every stale effect in scope
  -> acquire every replacement effect in scope
```

The scope is normative. Per-component ordering is insufficient when one
sibling's cleanup can overwrite a value installed by another sibling.

Together these forms predict ordering, failure signaling, invalid-phase,
ownership, and cross-resource interference tests better than a generic
`preserve-invariant` label.

## Repeated counterexample

Correct phase order does not guarantee usable resources.

Starlette #1213 preserved:

```text
startup -> requests -> shutdown
```

but startup and requests could run in different event loops. Resources created
during startup could then be unusable during requests.

The missing relation was:

```text
setup context identity
  == active-use context identity
  == teardown context identity
```

React #18096 repeats the shape in another substrate:

```text
structural unmount
  -> same fiber owns deferred cleanup
  -> cleanup completes
```

The correct warning depends on whether cleanup belongs to the same fiber, a
different fiber, no fiber, or is currently running. Mount state and phase order
alone are insufficient.

Lifecycle meaning can therefore require temporal order, scope, and subject
identity continuity. The repeated abstract relation is identity across phases;
the concrete identity type remains domain-specific.

## Unconfirmed candidate

urllib3 #1039 requires a replay protocol:

```text
capture position
  -> consume
  -> restore
  -> repeat or fail
```

This form did not recur in either the Starlette or React corpus. It remains a
candidate, not a shared grammar production.

React reproduces the broader identity-continuity problem, but not event-loop
identity specifically. Keep concrete context, task, fiber, resource, and
transaction identity types explicit rather than collapsing them prematurely.

## Current grammar boundary

The studies support a layered result:

1. A small cross-domain change vocabulary exists.
2. Domain-specific grammars can narrow those dimensions.
3. Narrower forms improve evidence prediction.
4. Essential meaning can still remain in free-text role bindings.

The current artifacts are useful for:

- structured annotation;
- review orientation;
- delta classification;
- validation planning; and
- exposing missing evidence.

They are not ready for:

- compiling product intent;
- mechanical semantic comparison;
- conformance checking;
- autonomous contract evolution; or
- claims of contract-DAG completeness.

## First generate-and-check result

React #18554 supplied a post-corpus tracer bullet. A layered contract was
frozen from the pull request intent and base tree before reading the historical
target diff. An LLM-generated effect kernel was then checked across all 341
bounded batches of zero through four effects.

The validator:

- accepted the generated release/acquire/detach implementation;
- accepted a second implementation with different within-phase traversal;
- rejected a retained-chain mutant despite its correct visible trace;
- rejected per-effect release/acquire interleaving;
- rejected an implementation that silently skipped siblings; and
- returned `unknown` when asked to establish unsupported context identity.

The historical implementation used a different private source shape but
realized the same relations. This is evidence for generate-and-check rather
than source compilation.

The result is narrow. It validates an extracted finite kernel, not an actual
React patch or unrestricted code. Contract authorship, generation, and
verification were not independent. See
[`experiments/react-18554/`](./experiments/react-18554/).

## Second-domain actual-patch result

Starlette #1213 supplied a second alignment probe at its real `TestClient`
boundary. Three plain product decisions generated identity-continuity
capsules. A product-neutral decision compiler contains no Starlette semantics.

Against the pinned historical repository:

- the base fails the context-affinity check;
- a generated patch passes;
- the historical accepted implementation also passes;
- a per-request-portal mutant fails; and
- a retained-closed-portal mutant fails.

This improves external validity: the checker executes an actual repository
patch through a public interface. It does not establish amortized reuse. The
shared compiler was extracted during this experiment, and one agent still
authored question options, patch, adapter, and mutants. A third domain must
reuse the compiler unchanged and separate at least one evidence author. See
[`experiments/starlette-1213-alignment/`](./experiments/starlette-1213-alignment/).

## Provisional schema

```text
lifecycle
  phases: before -> active -> after
  outcome: complete | failed
  authority: owner
  scope: affected subjects (candidate)
  continuity:
    subject identity: repeated
    context identity: typed candidate
    resource identity: candidate
```

Phases, outcomes, authority, broader lifecycle ordering, and abstract
subject-identity continuity have repeated support. Scoped
release-before-acquire and concrete identity types remain provisional.

## Next earned test

The third domain is complete. The next highest-value test is a second annotator
using the frozen corpora and guides. Measure agreement on:

- delta classes;
- production selection;
- role boundaries;
- predicted evidence obligations; and
- compression success versus residual obligation.

A fourth domain should target transactions or resource pools to distinguish
subject, context, and resource identity and to test prepare/commit/rollback.

Do not build a compiler before these relations recur.
