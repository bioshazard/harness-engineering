# Validation

## Method

The passive-effect grammar was derived only from the first 10 React changes.
The five later changes were then annotated against the frozen productions.

This is chronological but not blinded. Corpus screening exposed titles and
diffs. The same analyst ran all three corpus studies. This tests cross-domain
transfer, not freedom from analyst expectancy or annotator dependence.

## Results

| Pull request | Application | Result |
| --- | --- | --- |
| [#17947](https://github.com/react/react/pull/17947) | order effect phases | Success |
| [#18030](https://github.com/react/react/pull/18030) | gate effect policy | Success |
| [#18096](https://github.com/react/react/pull/18096) | guard effect action | Compression failure |
| [#18307](https://github.com/react/react/pull/18307) | guard effect action | Success |
| [#18322](https://github.com/react/react/pull/18322) | revise effect implementation | Success |

All five changes map structurally. Four preserve their important meaning. One
leaves its central identity obligation in prose.

Fourteen of 15 predicted evidence clauses have corresponding executable or
static evidence. However, #18096 adds same-owner, other-owner, no-cleanup, and
currently-cleaning distinctions that the grammar does not predict. As in the
Starlette study, evidence precision alone overstates compression.

## Successful transfer

#17947 strongly supports a scoped release-before-acquire form:

```text
release every stale effect in batch
  -> acquire every replacement effect in batch
```

The scope matters. Per-component ordering would still allow one sibling's
cleanup to overwrite a ref installed by another sibling's new effect.

#18030 shows rollout policy is part of the change, not deployment trivia. Its
two controls have a dependency: deferred unmount cleanup is valid only with
the two-pass release-before-acquire behavior.

#18307 distinguishes an illegal action by execution phase. #18322 correctly
classifies implementation-only state relocation with no semantic delta.

## Compression failure

### Owner identity during deferred release

#18096 suppresses an unmounted-update warning while, and only while, the same
fiber still owns pending passive cleanup.

```text
structurally unmounted
  -> same owner has deferred release pending
  -> release executes
```

Mount state alone cannot choose the diagnostic:

- no pending cleanup: warn;
- another fiber has pending cleanup: warn;
- the same fiber has pending cleanup: suppress the generic warning; and
- the same fiber is currently cleaning up: emit a cleanup-specific warning.

`guard-effect-action` can carry these facts in its free-text context binding,
but does not represent owner identity across the deferred interval. The
relation therefore fails compression.

## Free prose

The five validation applications contain 20 free-text role bindings. One
central obligation remains explicitly residual. Machine-readable production
names still do not make identity or scope mechanically comparable.

## Decision

The passive-effect grammar improves lifecycle compression but still fails the
full success condition.

- Release-before-reacquire is supported across siblings and replacements.
- Policy gating and implementation-only classification transfer cleanly.
- Identity continuity recurs independently of Starlette, now across structural
  unmount and deferred cleanup rather than event loops.
- The common relation appears to be subject identity across lifecycle phases;
  the concrete identity type remains domain-specific.

Promote identity continuity from a single-domain curiosity to a repeated
change dimension. Do not pretend that one generic `identity` field captures
event-loop, task, fiber, resource, transaction, or authority identity.
