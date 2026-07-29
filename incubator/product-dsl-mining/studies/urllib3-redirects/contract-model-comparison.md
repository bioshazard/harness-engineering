# Contract Model Comparison

## Result

The mined grammar supports parts of the current contract model. It does not
validate the complete hierarchy or contract DAG.

## What survives

The contract capsule fields recur in the corpus:

| Mined form | Contract concern |
| --- | --- |
| recognize trigger | allowed events and transitions |
| constrain transition | policy, guarantee, forbidden outcome |
| transform message | effect and interface constraint |
| relocate authority | owner, dependency, architectural delta |
| preserve invariant | guarantee and evidence requirement |
| expose observation | observation and receipt input |

The semantic, architectural, and implementation delta split is useful. #1146
is primarily architectural despite moving hundreds of lines. #1511 changes a
security promise with a small implementation diff.

The Change Translation sequence also survives:

```text
mismatch -> operational claim -> owner -> bounded consequence -> evidence
```

The issue and review records often supply the mismatch and policy. The diff
supplies ownership and realization. Tests supply bounded evidence.

## What changes

The fixed navigation spine did not emerge from this corpus. Changes cross
product, operation, module, and implementation concerns in one transition.
Those levels remain useful views, but the study gives no evidence that they are
a stable grammar.

A change production is not a contract capsule. It describes a delta between
capsules or realizations. The contract model needs both:

```text
state contract + change production -> next state contract
```

Evidence requirements can be proposed from change form before a complete
contract DAG exists. This does not make a capsule `supported`; exact governed
requirements are still needed for that stronger result.

## What remains unsupported

The corpus does not establish:

- receipt composition;
- assurance levels;
- delegation frontiers;
- evidence invalidation through a DAG;
- independent verifier trust;
- progressive hierarchy realization; or
- superiority over ordinary review cost.

Those claims require the adversarial protocol or a different study.

## Counterexample pressure

#1039 exposes a missing concept. A request-body cursor is captured before an
effect and consumed later. Neither a generic invariant nor the current capsule
fields make that lifecycle concise.

Do not add a lifecycle taxonomy from one case. Retain the residual and look for
the same protocol in another corpus.

## Disposition

Retain:

- explicit authority;
- policies and invariants;
- effects and observations;
- evidence requirements;
- delta classification; and
- correction at the earliest wrong claim.

Treat as unvalidated:

- the stable product-to-code spine;
- contract DAG completeness;
- receipt composition; and
- progressive delegation.

Add one provisional relation:

```text
contract_before
  + typed change form
  + validation evidence
  -> candidate contract_after
```

It is a research result, not a canonical replacement.
