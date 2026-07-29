# Agent Implementation and Conformance

> Status: working model.

## Core claim

> A coding agent may search many implementation choices. An authority-approved
> contract and independently pinned verifier decide which choices are
> acceptable.

The contract constrains meaning. It does not prescribe private source shape.

```text
formal contract
  -> defines allowed behavior

coding agent
  -> searches implementation choices

checker
  -> accepts or rejects a candidate

receipt
  -> records the result, scope, and assumptions
```

## Acceptance boundary

A candidate is evaluated against a declared operation, not against an expected
implementation pattern.

```text
contract
  input: authorized advance request
  guarantee: selected next topic has no deletion timestamp
  forbidden: a deleted topic becomes current

candidate A
  deletedAt === undefined

candidate B
  an eligibility index

candidate C
  a different pure selector
```

Any candidate can conform. The checker evaluates the guarantee and forbidden
outcome.

## Useful levels of conformance

| Method | Result |
| --- | --- |
| Examples and unit tests | Evidence for selected cases. |
| Properties, fuzzing, and mutation calibration | Adversarial executable evidence. |
| Exhaustive finite comparison | Proof within a declared finite abstraction. |
| Restricted implementation plus verifier | Refinement proof under explicit assumptions. |
| Runtime observation | Evidence for observed production traces. |

Do not call executable evidence a proof. Do not call a bounded proof a claim
about omitted states.

## Finite transition kernels

The first useful target is a pure, consequential transition kernel:

- reducer;
- validator;
- authorization decision;
- allocation or pricing rule; or
- protocol materializer.

For a declared finite abstraction, compare the real implementation with a
reference operation for every reachable abstract state and valid event.

```text
for every reachable abstract state and valid event:
  implementation result = reference operation result
```

This permits implementation freedom while proving conformance within the
declared abstraction.

## Honest limits

Arbitrary TypeScript with unrestricted I/O, dynamic behavior, external
services, and unbounded execution cannot receive a universal conformance proof
from this stack.

Use one of these responses:

1. declare a finite abstraction and its exclusions;
2. restrict a small implementation kernel so a verifier can reason about it;
3. record executable evidence as `supported`; or
4. record the uncovered claim as `unknown`.

The result vocabulary remains:

```text
supported
violated
unknown
out of scope
```

`Unknown` is a result. It must not become implicit approval.

## Generate and check

The practical loop is not autonomous trust. It is generate and check.

```text
agent proposes code
  -> type, interface, and effect checks
  -> model-derived comparison or properties
  -> mutation calibration
  -> optional runtime observation
  -> evidence-backed receipt
```

The strength of this loop depends on the acceptance oracle. A weak test suite
allows a candidate to satisfy tests while violating intent. An explicit
operation contract reduces that loophole surface.

Independence is operational, not rhetorical. Protected control must pin the
contract DAG, verifier, and evidence producers. If the agent can rewrite all
three plus the authority record, the receipt is self-attestation.
