# Contract DAG

> Status: canonical model.

The formalism stack is a contract DAG.

```text
approved outcome
  -> capability obligations
    -> operation obligations
      -> module obligations
        -> implementation obligations
          -> source realization
```

The levels are navigation views, not a required tree. Nodes can share
dependencies. One persistence adapter can support several operations.

## Node

Each node declares:

```text
identity
assumptions and exclusions
authority
normative projections
implementation freedom
evidence requirements
dependencies
```

Prose is an annotation. A normative projection has a typed shape:

```text
requirements         CUE, Doorstop, Gherkin, or equivalent
state transition     TypeScript, XState, TLA+, or equivalent
relational model     Alloy or equivalent
schema/interface     OpenAPI, AsyncAPI, Pact, or equivalent
policy               Rego or equivalent
property             fast-check, QuickCheck, or equivalent
source graph         Grove, CodeQL, Semgrep, or equivalent
runtime trace        OpenTelemetry or equivalent
proof                Dafny, Lean, Verus, or equivalent
human approval       protected decision record
```

The shape is stable. Its realization is replaceable. A TypeScript finite
enumerator and TLA+ can realize the same state-transition shape at different
assurance levels.

## Edge

An edge means a receipt depends on another receipt. It is not proof that a
child implies a parent. Parent obligations require exact evidence or explicit
refinement evidence. A child cannot discharge a parent by naming it.

Evidence names one obligation, projection revision, adapter, producer,
realization revision, assurance level, scope, and result.

## Receipt meaning

`Supported` means:

> Every required projection in this governed contract DAG has current evidence
> at its required assurance level, and every node is operator-approved or
> covered by a bounded delegation grant.

It does not mean every human concern was encoded. The authority approval is a
closed-world boundary, not a proof of product completeness.

The result vocabulary is:

```text
supported
violated
unknown
out_of_scope
```

## Delegation frontier

The operator pins selected contracts. Delegation grants authorize descendant
realization by capsule kind, projection shape, observed effect, and environment.

The frontier can rise only when the newly operator-owned ancestor has executable
evidence capable of rejecting bad descendant realizations. Confidence without
such an oracle is not authority.

Delegation is scoped and reversible:

```text
domain × obligation × risk × agent × adapter × environment
```

Novel effects, stale environments, failed evidence, and missing oracles retract
delegation and trigger escalation.

## Trust

Generation and verification are separate Modules. A protected authority pins:

- contracts at and above the current delegation frontier;
- bounded grants for descendant realization;
- the verifier revision; and
- allowed evidence producers.

The verifier checks exact requirements, assurance, producer identity, and
current realization hashes. If one actor can rewrite code, evidence, verifier,
and authority lock, the stack provides traceability but no independent trust.

## Traversal

Humans can align informally at the top, approve a frontier, and inspect downward
only on escalation. Agents realize the descendant DAG. Correction starts at
the earliest wrong projection; onboarding and recovery traverse the same DAG in
the opposite direction.
