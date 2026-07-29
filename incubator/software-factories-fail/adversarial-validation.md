# Adversarial Validation

> Status: executable protocol; human study not yet run.

The conjecture is useful only if it can fail.

For a criticized change, encode the reviewer's correction without prescribing
literal code. Then test whether the stack:

1. rejects the criticized implementation;
2. accepts an unseen acceptable implementation;
3. localizes correction to the earliest wrong projection;
4. preserves unrelated receipts;
5. costs less to author and review than direct source correction; and
6. remains valid for a later change.

A failure on any item is a counterexample to the strong conjecture.

The todo probe now executes machine-level attacks:

- prose relabeling cannot change normative meaning;
- projection changes stale evidence and authority approval;
- missing evidence cannot be replaced by descendant success;
- untrusted and under-assured evidence remains unknown;
- `out_of_scope` stays distinct;
- verifier revisions require authority approval; and
- a dispatch-source revision stales its prior source evidence.
- pinned frontier contracts resist fresh evidence for semantic weakening;
- capability delegation requires a composed executable oracle;
- product delegation is rejected while product has approval only;
- runtime drift and novel effects retract delegation; and
- authority-budget changes alter receipt identity.

Still untested:

- whether reviewers can express every real design correction as projections;
- whether acceptable alternatives remain broad enough;
- whether authoring cost beats ordinary review; and
- whether the DAG predicts future change locality.

Run the six-item protocol on completed PRs before claiming the conjecture as a
general property of software factories.
