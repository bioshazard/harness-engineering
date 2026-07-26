# Tool-agnostic Meta-hierarchy

> Status: working model.

## Core claim

The contract DAG is independent of the tools used to realize its projection
shapes.

```text
product
  -> capability
    -> operation
      -> module
        -> implementation
          -> code
```

The levels are hierarchical views over a DAG. Each capsule declares:

```text
identity
dependencies
assumptions
authority
guarantees
implementation freedom
evidence requirements
known exclusions
receipt
```

Authority flows downward. Evidence flows upward.

## Obligations

Each guarantee has a stable obligation identity and normative typed projection.
An exact evidence requirement names its adapter, producer, and assurance floor.

```text
obligation projection
  <- exact evidence requirement
  <- scoped adapter result
```

A capsule is supported only when every exact requirement is satisfied and every
dependency receipt is supported. Dependency is not implication: a child cannot
self-assert that it discharges a parent.
`Violated`, `unknown`, and `out of scope` remain distinct results.

Changing an obligation invalidates its evidence and every dependent receipt.
Unrelated receipts remain valid.

## Evidence adapters

The DAG selects a projection shape, not one formal language. Each obligation
uses the smallest suitable realization.

```text
TypeScript predicates  executable transitions and finite enumeration
property testing       generated implementation evidence
Alloy                  bounded relational structure
TLA+                   ordering, concurrency, and convergence
static analysis        source and authority boundaries
runtime observation    production traces and effects
proof tools            selected refinement or algorithm claims
human approval         approved closed-world boundary
```

Each adapter emits the same evidence shape:

```text
obligation and projection revision
realization revision
status
witness
assumptions
unmodeled surface
producer identity
```

The receipt records the result. It does not erase the adapter's scope or
limitations.

## Progressive realization

A human can approve an informal high-level claim. An agent proposes the next
capsules, formalizes their obligations, selects adapters, and realizes the
hierarchy down to code.

Review descends until the first disagreement. A correction changes the earliest
wrong obligation. The agent then realizes the affected hierarchy again.

Operator approval defines a movable frontier. Descendants require bounded
delegation grants. The frontier can rise only when the newly approved ancestor
has executable evidence capable of rejecting bad descendant realization.

The contract DAG and projection shapes are stable. TypeScript, Alloy, TLA+, and
other tools are replaceable realizations where they establish the required
shape and assurance.

See the canonical [Contract DAG](./contract-dag.md).
