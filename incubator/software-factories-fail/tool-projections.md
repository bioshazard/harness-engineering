# Tool Projections

> Status: working model.

One contract capsule can project into several specialist tools. No tool is the
semantic core. Each tool supplies a distinct kind of evidence or enforcement.

Select a tool only when a concrete obligation requires it.

## Contract data and traceability

| Software | Role | Does not establish |
| --- | --- | --- |
| CUE | Validates structured contract data, constraints, and defaults. | That the product claim is valuable or code conforms. |
| Doorstop | Maintains requirement identifiers, hierarchy, and trace links. | Semantic correctness. |
| OpenFastTrace | Reports traceability and coverage across artifacts. | That linked artifacts satisfy each other. |
| Gherkin | States concrete, human-readable behavior examples. | Exhaustive invariants. |
| Cucumber | Executes Gherkin scenarios as acceptance evidence. | Behavior outside its examples. |

## Operations and interfaces

| Software | Role | Does not establish |
| --- | --- | --- |
| XState | Executes and tests selected statechart or workflow models. | Exhaustive correctness of arbitrary implementations. |
| OpenAPI | Defines synchronous HTTP interface contracts. | Complete system behavior. |
| AsyncAPI | Defines asynchronous message and event interfaces. | Delivery, ordering, or consumer correctness. |
| Pact | Checks consumer and provider interface compatibility. | End-to-end semantic correctness. |
| Open Policy Agent and Rego | Enforces selected authorization, admission, and environment policies. | That the policy is wise or complete. |

## Formal behavior

| Software | Role | Best fit |
| --- | --- | --- |
| Alloy | Finds bounded relational counterexamples. | Ownership, permissions, lineage, topology, configuration. |
| TLA+ | Checks abstract temporal and concurrent behavior. | Ordering, retries, delivery, liveness, convergence. |
| Dafny | Verifies selected algorithm and refinement claims. | Small consequential kernels. |
| Why3 | Discharges proof obligations through multiple provers. | Function and algorithm contracts. |
| Frama-C | Analyzes and verifies C programs. | C safety and critical routines. |
| SPARK | Provides analyzable Ada contracts and verification. | High-assurance Ada components. |
| Prusti | Verifies Rust programs with specifications. | Selected Rust correctness properties. |
| Verus | Verifies Rust programs using proof-oriented specifications. | Verified Rust kernels. |
| Lean | Supports machine-checked mathematical and program proofs. | Proof-heavy kernels and formal models. |
| Coq | Supports machine-checked proofs and extraction. | Proof-heavy kernels and semantics. |
| Isabelle | Supports interactive theorem proving. | Formal models and proofs. |

Formal tools prove only their model or specification under stated assumptions.
They do not automatically establish that a wider system or environment matches
that model.

## Program structure and static obligations

| Software | Role | Does not establish |
| --- | --- | --- |
| Grove | Queries symbols, paths, dependencies, runtime links, and provenance as program structure. | Domain ownership or product meaning without declared contracts. |
| Semgrep | Finds configured structural and security patterns. | Absence of unmodeled patterns. |
| CodeQL | Queries code and data-flow properties. | Product-level correctness. |
| Language-native analyzers | Check type, lint, and language-specific constraints. | Semantic conformance beyond their rules. |

## Executable and adversarial evidence

| Software | Role | Does not establish |
| --- | --- | --- |
| Hypothesis | Generates property-based test cases for Python. | A proof outside generated coverage. |
| QuickCheck | Generates property-based test cases. | A proof outside generated coverage. |
| fast-check | Generates property-based test cases for TypeScript and JavaScript. | A proof outside generated coverage. |
| Stryker | Calibrates JavaScript and TypeScript test sensitivity with mutants. | Architectural quality or complete behavioral coverage. |
| PIT | Calibrates Java test sensitivity with mutants. | Complete behavioral coverage. |
| mutmut | Calibrates Python test sensitivity with mutants. | Complete behavioral coverage. |
| AFL++ | Searches native programs with fuzzing. | Absence of unexercised defects. |
| libFuzzer | Searches native libraries with coverage-guided fuzzing. | Absence of unexercised defects. |
| cargo-fuzz | Applies fuzzing to Rust targets. | Absence of unexercised defects. |
| Jazzer | Applies fuzzing to JVM targets. | Absence of unexercised defects. |

## Runtime evidence

| Software | Role | Does not establish |
| --- | --- | --- |
| OpenTelemetry | Records traces, metrics, logs, and semantic observations. | Permitted behavior for unobserved traces. |

## Projection rule

For each capsule, declare the claim first. Then select the smallest tool set
that can establish the required assurance level.

```text
claim: deleted topics are ineligible for board advance

possible projections:
  fast-check     implementation property evidence
  Alloy          bounded relational counterexample search
  TLA+           temporal ordering model, if peer arrival matters
  Grove          current reducer and state-field bindings
  OpenTelemetry  observed production transition evidence
```

The tools complement one another. Their results become one receipt only when
they identify the same contract, revision, scope, assumptions, and conclusion.
