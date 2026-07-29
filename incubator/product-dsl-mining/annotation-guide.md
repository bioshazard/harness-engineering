# Annotation Guide

## Unit

One record describes one merged pull request:

```text
intent + before tree + after tree + evidence
```

Use the pull request base and head commits. Do not use the current source tree
as a substitute.

## Fact status

Use one status for each claim:

- `observed`: a source record or diff states the fact directly;
- `inferred`: the analyst derives the fact from multiple observations; or
- `proven`: executable or formal evidence establishes the claim within its
  stated scope.

Tests prove only the exercised examples. They do not prove the complete product
claim. Record confidence as `high`, `medium`, or `low`.

## Product concepts

Annotate only concepts that help explain the transition:

- actor and goal;
- capability and command;
- event, state, and transition;
- policy and invariant;
- effect and observation;
- risk, metric, and assumption.

Omit an empty category. Do not invent a concept to complete the list.

## Delta classes

Set each class independently:

- `semantic`: observable promises or forbidden outcomes changed;
- `architectural`: ownership, interface, dependency, or effect boundary changed;
- `implementation`: realization changed without requiring either prior change.

One pull request can contain more than one class.

## Grammar application

Apply one or more productions from the study's `grammar.json`. Bind every
required role. The binding can contain short domain prose. A production fails
when the prose must carry a relationship that the production does not
represent.

For validation records, write the predicted evidence before comparing it with
the changed tests and review record.

## Evidence

Name evidence by scope:

- unit example;
- integration example;
- negative or boundary example;
- compatibility example;
- static structure;
- review statement; or
- CI result.

Historical CI data can be unavailable. Record `unknown`; do not infer a pass
from merge status.

## Residual prose

Record an obligation as residual when no frozen production preserves it.
Count obligations, not words alone. A short omitted safety rule matters more
than a long implementation note.

## Review procedure

1. Read issue and pull request records.
2. Inspect the base-to-head diff.
3. Separate observed facts from inferences.
4. Annotate concepts and delta classes.
5. Apply grammar productions.
6. Predict evidence.
7. Compare predictions with tests, review, and CI records.
8. Record residual obligations and confidence.
