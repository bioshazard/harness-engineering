# Progressive Hierarchy Realization

> Status: conjecture.

## Core claim

A human can align with an agent at a high level without first encoding the
complete formal hierarchy. The agent can progressively realize that alignment
into contracts, constraints, evidence, and code.

```text
conversation
  -> product contract
  -> capability and operation contracts
  -> ownership, invariants, and effects
  -> implementation constraints
  -> code
  -> receipts
```

The human reviews each level only as needed. An approved level becomes the
authority for the levels below it.

## Delegation

A human can delegate a change at any capsule in the hierarchy. The coding agent
delivers the complete subtree below that capsule, down to code and evidence.

The agent may propose descendants. It must not weaken an approved ancestor to
make its implementation pass. A change to the delegated promise requires human
alignment at that level.

> Authority flows downward. Evidence flows upward.

## Progressive correction

Review starts at the highest changed claim and descends until the first
disagreement. The human corrects that level. The agent then regenerates the
affected subtree.

A correction can constrain:

- product meaning;
- capability or operation behavior;
- ownership and boundaries;
- invariants and effects;
- architecture or algorithm; or
- literal syntax, when syntax is part of the requirement.

This avoids a complete specification before work starts. Precision increases
only where correction requires it.

## Ambiguity

The agent must preserve unresolved ambiguity as `unknown` or request a decision.
It must not silently turn uncertainty into an implementation choice.

High alignment comes from finding the earliest wrong interpretation, correcting
it, and realizing the hierarchy again beneath that correction.
