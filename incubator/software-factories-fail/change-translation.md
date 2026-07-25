# Change Translation

> Status: working model.

## Core claim

> A code change turns a product mismatch into an operational claim, changes the
> module that owns that claim, and makes its consequences explicit and bounded.

This statement applies to incident response and to feature work.

- An incident is a mismatch between promised and observed product behavior.
- A feature is a mismatch between current and required product behavior.
- A code edit is justified only when it repairs one mismatch or realizes one
  new requirement.

The edit is not the unit of understanding. The translated claim is.

## Four maps

```text
product mismatch
  -> operational claim
  -> owner of state, effects, and invariants
  -> explicit and bounded consequences
```

| Map | Question | Output |
| --- | --- | --- |
| Product | What promise is broken or required? | A user-visible outcome. |
| Operational | Which flow realizes that outcome? | A command, event, or state transition. |
| Ownership | Who may change that flow and guarantee its facts? | One owning module and its interface. |
| Change | What must change with it, and where must propagation stop? | An affected path and an expected boundary. |

These maps are related, but not interchangeable. A file tree can help find an
owner. It does not establish ownership. A test can show a behavior. It does
not choose the product claim that matters.

## Operational claim

An operational claim describes a concrete system fact in terms that can be
tested and reviewed.

For example:

```text
product mismatch: A deleted topic can return to discussion.
operation: Advance from the current topic to the next eligible topic.
owner: Board reducer.
invariant: A deleted topic is never eligible to become active.
forbidden outcome: A topic with deletedAt = 0 becomes active.
boundary: Signature admission and network delivery are not evaluated here.
```

This is smaller and more useful than: "change the truthiness check in the
reducer." The latter names an edit. The former states why the edit exists and
what must remain true after it.

## The human contribution

Tools can extract dependencies, replay traces, generate bounded cases, and
link a test to a reducer. They need a person to select the right claim.

The human contribution is to decide:

- which product mismatch is meaningful;
- which operational claim expresses it;
- which module owns the authority to make it true;
- which effects and invariants belong to that owner; and
- which consequences are expected, forbidden, or outside the present model.

This is design judgment. It is not a substitute for automated evidence. It
selects the question that automated evidence must answer.

## Onboarding implication

Do not onboard a person by asking them to memorize files. Onboard them by
rehearsing change translation.

For each important flow, give the learner:

1. one product outcome;
2. one concrete execution trace;
3. the owner of the relevant transition and invariant;
4. one small change request; and
5. a comparison between their predicted change path and the real path.

The learner is ready to change a part of the system when they can answer:

```text
What promise is changing?
Which operation realizes that promise?
Who owns its state and invariant?
What else must change, and where should propagation stop?
How will we know the claim is true?
```

They do not need to know every file. They need a usable theory for the next
change.

## Review implication

A good pull request makes the translation inspectable. It should let a
reviewer reconstruct:

```text
product mismatch
  -> operational claim
  -> owner
  -> intended and forbidden state changes
  -> evidence
  -> unmodeled boundary
```

The code diff remains necessary. This projection tells the reviewer what to
simulate when they read it.
