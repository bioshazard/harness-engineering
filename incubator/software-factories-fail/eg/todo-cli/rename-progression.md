# Rename progression

## Informal alignment

> A user can correct one task's text without changing its identity, completion
> state, or any unrelated task.

The request did not prescribe source shape, storage, or an algorithm.

## Hierarchy realization

```text
product
  add: correct task text

capability
  add: rename one persistent todo

operation.rename
  selected todo receives nonempty text
  identity and completion remain unchanged
  missing identity changes nothing
  unrelated todos remain identical

module.rename-flow
  TodoList owns the transition
  TodoStore owns persistence
  CLI owns parsing and presentation

implementation.rename
  bounded executable transition contract
  persistent CLI execution

code.rename
  renameTodo(state, id, text)
  todo rename <id> <text>
```

The implementation remained free until the code level.

## Evidence

The TypeScript checker evaluated 49 bounded state-target pairs. The CLI evidence
renamed a completed todo, reloaded persisted state, and checked its identity,
completion state, and sibling.

A mutant changed the renamed todo's identity. It changed the requested text but
failed the operation contract:

```text
VIOLATED mutant.rename-new-identity
```

The realized hierarchy produced a supported product receipt.

## Reflection

The progression forced the important design claim to appear before code:
rename changes text, not task identity. The mutant showed why a test that checks
only the new text is insufficient.

The hierarchy also exposed over-invalidation. Removing editing from one shared
exclusion rewrote every capsule contract. Rename also changed shared application
files and the shared `conformance.ts` evidence producer. Therefore every
existing operation receipt changed, although add, list, and complete semantics
did not.

This is artifact coupling, not semantic change propagation. The current
file-level source bindings and producer hash are too coarse to preserve
unrelated receipts.

This result prompted a locality follow-up:

- stable identities for individual guarantees;
- explicit evidence-to-obligation discharge links;
- referenced inherited policy instead of copied assumptions and exclusions;
- operation-specific checker provenance; and
- symbol-level or operation-specific source bindings.

The follow-up implemented each seam. A simulated change to the bound
`renameTodo` symbol now changes the rename receipts and their ancestors. The
add, list, and complete operation receipts remain identical. An undisclosed
obligation makes its capsule and ancestors `unknown`.

The exercise supports progressive hierarchy realization and now demonstrates
computable receipt locality rather than only describing it.
