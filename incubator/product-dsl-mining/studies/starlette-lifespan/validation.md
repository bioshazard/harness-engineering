# Validation

## Method

The lifecycle grammar was derived only from the first 10 Starlette changes.
The five later changes were then annotated against the frozen productions.

This is chronological but not blinded. Corpus screening exposed titles and
diffs. The same analyst ran both corpus studies. This tests cross-domain
transfer, not freedom from analyst expectancy or annotator dependence.

## Results

| Pull request | Application | Result |
| --- | --- | --- |
| [#1055](https://github.com/Kludex/starlette/pull/1055) | revise lifecycle evidence | Success |
| [#1157](https://github.com/Kludex/starlette/pull/1157) | relocate lifecycle owner | Compression failure |
| [#1213](https://github.com/Kludex/starlette/pull/1213) | bracket availability | Compression failure |
| [#1227](https://github.com/Kludex/starlette/pull/1227) | bracket; signal; translate | Success |
| [#1110](https://github.com/Kludex/starlette/pull/1110) | revise lifecycle evidence | Success |

All five changes map structurally. Three preserve their important meaning. Two
leave central obligations in prose.

Fourteen of 15 predicted evidence clauses have corresponding executable or
static evidence. However, #1213 contains four central context-affinity checks
that the grammar did not predict. Precision alone therefore overstates the
grammar's usefulness.

## Successful transfer

#1055 and #1110 correctly classify test and documentation changes with no
runtime semantic delta.

#1227 is a strong lifecycle match. Context-manager entry brackets availability;
exit brackets shutdown; startup and shutdown produce distinct failure signals;
and legacy generator forms translate into the new representation under a
deprecation policy.

## Compression failures

### Execution substrate

#1157 moves lifecycle execution to AnyIO, but `relocate-lifecycle-owner` does
not capture backend portability, structured cancellation, or context
propagation. Those properties remain prose.

### Context affinity

#1213 satisfies ordinary bracket ordering but still fails when startup-created
resources belong to another event loop. The important claim is:

```text
context created during setup
  == context used by every active request
  == context used during teardown
```

`bracket-availability` represents order, not identity. It did not predict the
event-loop and task-identity assertions that dominate the regression test.

## Free prose

The seven validation applications contain 28 free-text role bindings. Two
central obligations remain explicitly residual. As in the first study, the
structure is machine-readable while most semantics are not.

## Decision

The lifecycle grammar improves domain-specific compression but still fails the
full success condition.

- `bracket-availability` is supported by multiple discovery and validation
  examples.
- Evidence-only change classification transfers cleanly.
- Context affinity and execution-substrate portability are missing.
- Broad production names still permit prose to carry essential meaning.

Do not add a generic context taxonomy from one held-out change. Retain
`context-affinity` as a candidate and seek recurrence in another domain.
