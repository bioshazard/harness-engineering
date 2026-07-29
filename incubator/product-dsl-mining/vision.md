# Product DSL Mining

> Status: research plan.
>
> This note uses the main writing principles in ASD-STE100 Issue 9. It uses
> short sentences, active voice, and consistent terms. It is not a certified
> ASD-STE100 compliance assessment.

## Vision

Mine a provisional product grammar from real software changes.

Do not impose a complete grammar before the study. Let repeated change forms
define the candidate grammar.

The unit of study is:

```text
product intent
+ program state before
+ program state after
+ validation evidence
```

A pull request is one bounded transition between two versions of a product.
Issues, reviews, tests, migrations, contracts, and traces can explain the
transition.

## Question

Can product history reveal a small machine-readable grammar that:

- describes unseen product changes;
- preserves their important meaning;
- separates product changes from refactors;
- predicts required validation; and
- exposes missing or inconsistent obligations?

## Boundary

Start with one mature open-source project and one bounded feature.

Use 10 merged pull requests for discovery. Use 5 later pull requests for
validation. Prefer changes from before common AI-assisted development.

Do not crawl the complete project first. Do not build a compiler first.

## Mining operation

### 1. Select the corpus

Select a feature with clear state and policy. Record the selection rules.

Keep the discovery set separate from the validation set.

### 2. Preserve the source records

Export issues, pull requests, comments, reviews, timeline events, and commit
metadata. Keep the raw records unchanged.

Clone the Git repository. Use Git as the source of implementation history.

### 3. Reconstruct each transition

Reconstruct the complete source tree before and after each change.

Derive useful structural views:

- syntax;
- symbols and references;
- module dependencies;
- calls;
- control flow;
- data flow;
- schemas;
- interfaces; and
- tests.

Keep observed, inferred, and proven facts distinct.

### 4. Annotate product meaning

Record candidate product concepts:

- actors;
- goals;
- capabilities;
- commands;
- events;
- states;
- transitions;
- policies;
- invariants;
- effects;
- observations;
- risks;
- metrics; and
- assumptions.

For each claim, record its source, status, and confidence.

### 5. Find repeated change forms

Compare the discovery changes. Find forms such as:

- add a state;
- add a guarded transition;
- restrict an actor;
- strengthen an invariant;
- introduce an effect;
- move authority;
- add an observation; and
- turn an implicit rule into an explicit contract.

Treat each repeated form as a candidate grammar production.

### 6. Test the grammar

Apply the candidate grammar to the validation set.

Measure:

- how much free prose remains;
- which concepts recur;
- which concepts are change-specific;
- whether the grammar predicts evidence;
- whether it exposes missing paths; and
- whether it compresses the change without loss of meaning.

Record failures. Change the grammar only from observed evidence.

## First deliverable

Produce:

- a normalized change corpus;
- an annotation guide;
- a small candidate grammar;
- successful validation examples;
- failed validation examples; and
- a comparison with the current contract model.

The first deliverable is evidence about a grammar. It is not a final Product
DSL.

## Relation to current thinking

The notes in
[`software-factories-fail`](../software-factories-fail/)
are provisional hypotheses. This study will test them. Mined evidence can
confirm, change, or supersede them.

- [`Executable Product Stack`](../software-factories-fail/executable-product-stack.md)
  supplies the current `product -> capability -> operation -> module ->
  implementation -> code` spine.
- [`Contract Capsules`](../software-factories-fail/contract-capsules.md)
  supplies the current unit of responsibility.
- [`Contract DAG`](../software-factories-fail/contract-dag.md) supplies the
  current dependency and evidence model.
- [`Tool-agnostic Meta-hierarchy`](../software-factories-fail/meta-hierarchy.md)
  supplies the current projection vocabulary.
- [`Progressive Hierarchy Realization`](../software-factories-fail/progressive-hierarchy-realization.md)
  supplies the current human and agent realization conjecture.
- [`Change Translation`](../software-factories-fail/change-translation.md)
  supplies the current path from product mismatch to code change.
- [`Tool Projections`](../software-factories-fail/tool-projections.md) supplies
  the current evidence-adapter model.
- [`Adversarial Validation`](../software-factories-fail/adversarial-validation.md)
  supplies the current falsification method.

Do not preserve these models only because they already exist. Retain only the
parts that explain the mined changes and survive validation.

## Success condition

The study succeeds when a small grammar describes unseen changes, preserves
their important meaning, and identifies missing validation obligations.

The study fails when the grammar only renames pull-request prose, hides
important differences, or cannot predict useful checks.

## Current probe

[`Eigenslice 01: Scheduled Effects`](./eigenslice-01/) derives one grammar from
three Ghost changes and applies it to a later holdout.
