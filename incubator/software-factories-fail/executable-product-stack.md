# Executable Product Stack

> Status: canonical model for this incubator.

## Core model

```text
authority     approves the current contract boundary
contract DAG  defines obligations and dependencies
obligations   define required truth
tools         produce scoped evidence
receipts      compose and preserve evidence
humans        align and correct the hierarchy
agents        progressively realize it
```

The stable navigation spine is:

```text
product
  -> capability
    -> operation
      -> module
        -> implementation
          -> code
```

The executable structure is a DAG, so nodes can share dependencies. Each
obligation has a typed projection shape. Specialist tools realize those shapes;
they do not define the DAG.

Authority flows downward. Evidence flows upward.

## Completeness

A receipt is supported relative to a governed contract when every required
obligation has suitable current evidence at its assurance floor and every node
is approved or delegated. This is closed-world contract coverage, not proof
that the obligation set contains every human concern.

Completeness does not require every available tool. A small transition can use
executable TypeScript contracts. A concurrent protocol can require TLA+. A
relational invariant can require Alloy. The obligation selects the tool.

## Tool projections

Tools are evidence adapters beneath the hierarchy. They are not the semantic
spine.

```text
contract and data tools       validate obligation representation
interface and policy tools    constrain boundaries and authority
TypeScript and property tools establish executable behavior
Alloy and TLA+                check relational or temporal models
proof tools                   establish selected refinement claims
static analyzers              establish source obligations
runtime observation           supplies operational evidence
```

Each result names its obligation, contract and implementation revisions,
status, witness, assumptions, unmodeled surface, and producer.

The [tool projections](./tool-projections.md) are a catalog of possible
adapters, not a mandatory product architecture.

## Human and agent roles

Humans align on high-level intent, correct the earliest wrong obligation, and
set required assurance. Human approval can be a policy gate. It is not by
itself semantic conformance evidence.

Agents propose and realize the hierarchy below an approved capsule. They can
select implementations and evidence adapters. They cannot silently weaken an
approved ancestor.

The operator can raise the delegation frontier after calibrated success, but
only to an ancestor with executable evidence strong enough to reject bad
descendant realization. Novel effects, stale assumptions, or failed evidence
lower the frontier again.

Changing an obligation invalidates its evidence and every dependent receipt.
The affected hierarchy must be realized again. Unrelated receipts remain
valid.

This permits progressive alignment without a complete formal specification
before work starts.
