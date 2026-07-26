# Contract Capsules

> Status: working model.

## Core claim

> A contract capsule is a bounded unit of responsibility with explicit
> assumptions, authority, guarantees, implementation freedom, and evidence of
> conformance.

The capsule constrains the meaning of code. It does not prescribe the private
shape of code unless that shape is itself important.

Two implementations can satisfy the same capsule when they have the same
allowed observable behavior, preserve the same invariants, and stay within the
same authority and effect boundaries.

## Composition

Capsules form a contract DAG with hierarchical navigation views.

```text
product contract
  -> capability contract
    -> operation contract
      -> module contract
        -> implementation contract
          -> code
```

Each capsule states:

```text
assumptions
authority
allowed dependencies and effects
guarantees
implementation freedom
evidence requirements
known exclusions
receipt
```

A parent depends on child receipts. Dependency alone does not prove refinement.
The parent needs exact evidence or an independently checked refinement claim.

```text
child assumptions + evidence
  -> child guarantee
  -> parent precondition or observation
```

This is assume-guarantee reasoning. It permits local change and bounded
reasoning.

## Contract and realization

For an operation that advances a discussion board:

```text
contract
  input: authorized advance request
  guarantee: selected next topic has no deletion timestamp
  forbidden: a deleted topic becomes current
  owner: board domain
  effects: none

one realization
  reducer filters candidates with deletedAt === undefined
```

The predicate is not the contract. It is one realization. A different data
structure, algorithm, or decomposition can satisfy the same contract.

The program graph is evidence and navigation. It is not the semantic model.

## Rigor ladder

The repository can require different assurance levels for different capsules.

| Level | Required claim |
| --- | --- |
| 0 | The asset is known and classified. |
| 1 | The module has a purpose, owner, and boundary. |
| 2 | Public operations, invariants, and effects are declared. |
| 3 | Implementation structure conforms to declared boundaries. |
| 4 | Executable evidence checks the semantic contract. |
| 5 | A model checks bounded or abstract behavior. |
| 6 | A proof establishes refinement under explicit assumptions. |

Example assurance floors:

```text
UI formatting helper          level 1
board state reducer           level 4
peer convergence protocol     level 5
payment authorization kernel  level 6
```

Rigor is local, but its minimum is a repository policy. A team must not opt
out when a contract becomes inconvenient.

## Required policy floors

The repository can set rules such as:

```text
external effect
  requires: owner, declared capability, independent observation

authoritative state write
  requires: operation binding, invariant set, evidence

cross-module public interface
  requires: contract, compatibility evidence
```

The policy chooses the required rigor. A capsule chooses its implementation
freedom within that policy.

## Three kinds of change

Keep these diffs separate:

```text
semantic delta
  Changed promises, operations, guarantees, or forbidden outcomes.

architectural delta
  Changed ownership, public interfaces, dependencies, or effect boundaries.

implementation delta
  Changed realization with no required semantic or architectural change.
```

A complete module rewrite can have no semantic delta. A one-line predicate
change can have a semantic delta. The review must show both facts clearly.

## Consequence

The formalism can descend toward code as far as a capsule requires. It can
constrain imports, effects, writes, algorithms, resource budgets, or internal
sub-operations. These are constraints only when they protect a meaningful
guarantee or operational property.

Otherwise, source structure remains free. The graph is a lens on code, not a
mold for code.
