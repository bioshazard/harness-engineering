# Annotation Guide

> Status: pilot guide.
>
> This note uses the main writing principles in ASD-STE100 Issue 9. It is not a
> certified ASD-STE100 compliance assessment.

## Unit

One record describes one merged product change:

```text
intent
+ program state before
+ program state after
+ validation evidence
```

Do not describe the complete product.

## Source order

Use sources in this order:

1. product behavior in an issue or pull request;
2. review corrections and decisions;
3. complete source state before and after;
4. tests and migrations; and
5. inferred meaning.

Do not infer a product rule only from a function name.

## Claim status

Use one status:

- `declared`: a person states the claim in a source record;
- `observed`: the before and after program states show the claim;
- `inferred`: the annotator derives the claim from linked evidence; or
- `proven`: a named proof or exhaustive check establishes the claim.

Use `proven` rarely.

## Confidence

Use:

- `high` when direct evidence supports one interpretation;
- `medium` when linked evidence supports several interpretations; or
- `low` when the claim depends mainly on annotator judgment.

Confidence does not replace claim status.

## Required slots

### Intent

State the actor and desired outcome.

### Trigger

State the command and event that start the behavior.

### Subject

State the changed entity and its identity.

### Time

State current time, prior time, and time representation.

### Guard

State the condition and the behavior when the condition is absent.

### Transition

State the relevant truth before and after the change.

### Effect

State the effect type, target, and cardinality.

### Failure policy

State the failure condition, response, and bound.

### Observation

State the signal that makes the outcome visible.

### Evidence

State the evidence kind, oracle, source, and coverage status.

An edited test file is not sufficient. The test must observe the changed rule.

## Holdout rule

Freeze and hash the grammar before inspection of the holdout patch.

Do not add a field for the holdout. Record a failed fit.

If the holdout was inspected early, mark it contaminated and select another
holdout.
