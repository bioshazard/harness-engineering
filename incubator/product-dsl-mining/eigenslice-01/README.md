# Eigenslice 01: Scheduled Effects

> Status: complete pilot.
>
> This note uses the main writing principles in ASD-STE100 Issue 9. It uses
> short sentences, active voice, and consistent terms. It is not a certified
> ASD-STE100 compliance assessment.

## Question

Can three related product changes produce a grammar that:

- represents a later unseen change; and
- identifies a useful validation obligation?

## Result

Yes, with limits.

Three Ghost post-scheduling changes produced one
`scheduled-effect-change` grammar. The grammar represented a later holdout
without a new field. It also identified one missing test.

The holdout changed production code only. The grammar required this oracle:

```text
restart loads an old-created future-scheduled post
```

No current test in the pull request supplied that oracle.

This is weak positive evidence. It is not evidence for a general Product DSL.

## Corpus

| Role | Change | Product rule |
| --- | --- | --- |
| Discovery | [Ghost #6988](https://github.com/TryGhost/Ghost/pull/6988) | Normalize scheduler times before the adapter boundary. |
| Discovery | [Ghost #6990](https://github.com/TryGhost/Ghost/pull/6990) | Retry HTTP 503 failures with a bound. |
| Discovery | [Ghost #6993](https://github.com/TryGhost/Ghost/pull/6993) | Preserve cancellation multiplicity. |
| Calibration | [Ghost #7035](https://github.com/TryGhost/Ghost/pull/7035) | A missing prior time causes no deletion. |
| Holdout | [Ghost #7566](https://github.com/TryGhost/Ghost/pull/7566) | Bootstrap loads all persisted scheduled posts. |

All changes are from 2016. All changes affect Ghost post scheduling.

## Holdout correction

The first selected holdout was Ghost #7035. Its patch was inspected before the
grammar was frozen. This contaminated the holdout.

The study keeps #7035 as a calibration record. It does not count it as
validation.

The grammar was then frozen with this SHA-256 digest:

```text
7637d7238776685216097400daec9703e775dca1e238c1c3d2614956bc536781
```

Ghost #7566 was selected as the new holdout. Its patch was inspected after the
grammar was frozen.

## Method

For each change:

1. Read the pull request and relevant discussion.
2. Record the base, head, and merge commits.
3. Fetch the base and head commits with Git.
4. Compare the complete changed files.
5. Record the product rule and structural change.
6. Link each important claim to a source.

The study used GitHub for intent evidence. It used Git for implementation
evidence.

The discovery changes produced ten required slots:

```text
intent
trigger
subject
time
guard
transition
effect
failure policy
observation
evidence
```

Each slot must have a value or an explicit `not-applicable` value.

## Holdout application

The holdout fit the frozen slots:

| Slot | Ghost #7566 |
| --- | --- |
| Intent | Resume persisted scheduled posts after restart. |
| Trigger | Process bootstrap. |
| Subject | Persisted scheduled post. |
| Time | Future `published_at`. |
| Guard | Post status is `scheduled`. |
| Transition | Excluded by date window to loaded. |
| Effect | Register one publication callback. |
| Failure policy | Remove the creation-date window. |
| Observation | Old-created post registers or publishes. |
| Evidence | Missing bootstrap oracle. |

The implementation removed the `from` and `to` filters from
`_private.loadClient`. It changed one production file. It changed no test file.

The related issue supplied a reproduction:
[Ghost #7555 comment](https://github.com/TryGhost/Ghost/issues/7555#issuecomment-253706685).

## Executable check

Run:

```bash
bun test check.test.ts
bun run check
```

The check:

- verifies the frozen grammar digest;
- verifies that every record supplies every required slot;
- accepts the three discovery records;
- keeps the contaminated record separate; and
- marks the holdout `unsupported` because its evidence oracle has no source.

The check does not prove the product claims. It checks record shape and declared
evidence coverage.

## Effect on current thinking

The pilot supports parts of the current
[`software-factories-fail`](../../software-factories-fail/) model:

- A bounded product change can state a guarantee and evidence requirement.
- Guards, effects, and failure behavior need explicit owners.
- Evidence can expose an unsupported product claim.
- Product mismatch can translate into one operational change.

The pilot does not support the complete hierarchy:

```text
product -> capability -> operation -> module -> implementation -> code
```

The mined records naturally formed transition, effect, and evidence shapes.
They did not naturally form every hierarchy level. Do not make those levels
mandatory from this evidence.

## Limits

- One author created all five pull requests.
- One project and one feature supplied the corpus.
- Manual annotation can create post-hoc structure.
- No second annotator tested repeatability.
- The normalized records preserve selected evidence, not complete API
  responses.
- A missing test in one pull request does not prove that no repository test
  covered the behavior.
- Grammar fit does not yet show useful compression.

## Decision

Continue the mining study, but keep the grammar provisional.

Retain these candidate concepts:

- trigger;
- time;
- guard;
- transition;
- effect;
- failure policy;
- observation; and
- evidence.

Do not promote the current product hierarchy from this pilot.

The next eigenslice must test annotation repeatability or use a different
feature and author. It must not add a larger ontology.
