# Findings So Far

## Evidence base

Two historical corpora were studied:

| Corpus | Discovery | Validation | Compression success |
| --- | ---: | ---: | ---: |
| urllib3 redirects and retries | 10 | 5 | 4/5 |
| Starlette application lifespan | 10 | 5 | 3/5 |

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

This structure predicts ordering, failure signaling, invalid-phase, and
ownership tests better than a generic `preserve-invariant` label.

## Important counterexample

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

Lifecycle meaning can therefore require both temporal order and identity
continuity.

## Unconfirmed candidate

urllib3 #1039 requires a replay protocol:

```text
capture position
  -> consume
  -> restore
  -> repeat or fail
```

This form did not recur in the Starlette corpus. It remains a candidate, not a
shared grammar production.

Context affinity also appears strongly in only one held-out Starlette change.
It remains provisional until another domain reproduces it.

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

## Provisional schema

```text
lifecycle
  phases: before -> active -> after
  outcome: complete | failed
  authority: owner
  continuity:
    context identity: candidate
    resource identity: candidate
```

Only phases, outcomes, and authority have repeated support. Continuity remains
provisional.

## Next earned test

Use a third domain and a second annotator. Look specifically for:

- context or resource identity across phases;
- capture/restore replay;
- acquire/use/release;
- prepare/commit/rollback; and
- whether two annotators choose the same production and evidence obligations.

Do not build a compiler before these relations recur.
