# Three-Corpus Synthesis

## Studies

| Corpus | Discovery | Validation | Compression success |
| --- | ---: | ---: | ---: |
| urllib3 redirects and retries | 10 | 5 | 4/5 |
| Starlette application lifespan | 10 | 5 | 3/5 |
| React passive effects | 10 | 5 | 4/5 |

All studies use historical, pre-common-AI pull requests. All preserve source
records, base and head trees, structural views, annotations, predicted
evidence, and residual obligations.

The corpora are independent; the annotator is not. The synthesis cannot measure
inter-annotator agreement.

## What repeated independently

Authority relocation appears in both domains:

```text
redirect handling: ConnectionPool -> PoolManager
lifespan handling: application/middleware -> Router
```

This form preserves meaning only when evidence covers public parity, removal
from the old owner, and boundary behavior at the new owner.

The corpora also distinguish:

- semantic, architectural, implementation, and evidence-only changes;
- input or signal vocabulary changes;
- guarded or illegal transitions;
- explicit success and failure observations; and
- invariants that must survive a transition.

These are credible cross-domain change dimensions.

## What the lifecycle studies added

Starlette supplies repeated evidence for a real lifecycle form:

```text
setup complete
  -> active interval
  -> teardown complete
```

The form predicts ordering tests and distinct phase outcomes. It compresses
context-manager and generator lifecycle changes better than the first
grammar's generic `preserve-invariant`.

The held-out Starlette changes also expose a missing relation:

```text
setup context identity
  == active-use context identity
  == teardown context identity
```

Order is not enough. Resources can be correctly bracketed and still unusable
when phases execute in different event loops, tasks, transactions, or security
contexts.

React independently supplies a scoped replacement form:

```text
release every stale effect in a batch
  -> acquire every replacement effect in that batch
```

It also repeats the identity-continuity failure. A fiber can be structurally
unmounted while still owning deferred cleanup. Correct diagnostic behavior
depends on same-fiber identity across that interval; mount state and phase
order do not determine it.

## What did not yet repeat

urllib3 #1039 needs a replay protocol:

```text
capture position -> consume -> restore -> repeat or fail
```

Neither Starlette nor React supplies a second example of this form. Do not
promote it to the shared grammar yet.

React repeats abstract subject-identity continuity, but not event-loop identity
specifically. The shared relation is now credible; its concrete identity types
remain candidates.

## Revised conclusion

The evidence now supports a layered result:

1. A small cross-domain change vocabulary exists.
2. Domain grammars can narrow those verbs and improve evidence prediction.
3. Lifecycle meaning requires phase order, scope, and sometimes subject
   identity continuity.
4. Machine-readable role names do not make free-text bindings mechanically
   meaningful.

The current grammar is useful for annotation and validation planning. It is not
ready for compilation, conformance checking, or autonomous contract evolution.

The next earned schema fragment is:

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

`phases`, `outcome`, `authority`, broader lifecycle ordering, and abstract
subject identity now have repeated support. Scoped release-before-acquire and
concrete identity types remain provisional. Replay and
prepare/commit/rollback remain unconfirmed.
