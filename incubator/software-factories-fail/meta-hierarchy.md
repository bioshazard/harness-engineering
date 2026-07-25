# Tool-agnostic Meta-hierarchy

> Status: working model.

## Core claim

The contract hierarchy is independent of the tools used to establish its
claims.

```text
product
  -> capability
    -> operation
      -> module
        -> implementation
          -> code
```

Each capsule declares:

```text
identity
parent obligations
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

Each guarantee has a stable obligation identity. A child guarantee or evidence
item must state which parent obligation it discharges.

```text
parent obligation
  <- child guarantee
  <- evidence claim
  <- scoped result
```

A capsule is supported only when every required obligation is discharged.
`Violated`, `unknown`, and `out of scope` remain distinct results.

Changing an obligation invalidates its evidence and every dependent receipt.
Unrelated receipts remain valid.

## Evidence adapters

The hierarchy does not select one formal language or checker. Each obligation
uses the smallest suitable adapter.

```text
TypeScript predicates  executable transitions and finite enumeration
property testing       generated implementation evidence
Alloy                  bounded relational structure
TLA+                   ordering, concurrency, and convergence
static analysis        source and authority boundaries
runtime observation    production traces and effects
proof tools            selected refinement or algorithm claims
human review           claims not yet made computable
```

Each adapter emits the same evidence shape:

```text
obligation
contract revision
code or model revision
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

The meta-hierarchy is the stable framework. TypeScript, Alloy, TLA+, and other
tools are interchangeable obligation solvers beneath it.
