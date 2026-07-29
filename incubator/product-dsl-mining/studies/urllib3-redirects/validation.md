# Validation

## Method

The grammar was derived from the 10 discovery changes. It was then applied
without adding a production to the five later changes.

This is a chronological holdout, not a blinded study. Pull request titles and
diffs were visible during corpus screening. The result can test transfer. It
cannot exclude analyst expectancy bias.

## Results

| Pull request | Application | Result |
| --- | --- | --- |
| [#1039](https://github.com/urllib3/urllib3/pull/1039) | preserve invariant | Compression failure |
| [#1146](https://github.com/urllib3/urllib3/pull/1146) | relocate authority | Success |
| [#1346](https://github.com/urllib3/urllib3/pull/1346) | transform message; preserve invariant | Success |
| [#1511](https://github.com/urllib3/urllib3/pull/1511) | preserve invariant | Success |
| [#2272](https://github.com/urllib3/urllib3/pull/2272) | preserve invariant | Success |

The grammar structurally maps all five changes. Four compress without an
unmodeled obligation. One does not.

The applications predicted 15 evidence clauses. Fourteen have executable or
static evidence in the changes. The missing clause is an explicit example that
the no-filter path in #2272 avoids a copy. The grammar exposed that omission.

Every validation change modifies tests. Historical commit status is absent or
incomplete for several old heads. Merge status is not counted as CI evidence.

## Successful examples

### Authority relocation

#1146 moves redirect handling from two owners to PoolManager. The production
predicted public behavior parity, removal from the old owner, and boundary
tests at the new owner. The diff moves the redirect suite, removes
ConnectionPool behavior, and preserves PoolManager redirect history and body
replay.

### Security policy

#1346 removes configured sensitive headers on cross-host redirects. The grammar
predicted in-scope transformation, an unaffected case, and the downstream
request. The tests cover default removal, disabled removal, and a custom
header.

#1511 then preserves this rule across header-name casing. Its counterexample is
the lowercase spelling that bypassed the first implementation. The tests cover
default and custom header variants.

### Caller-owned input

#2272 preserves the caller's header mapping across redirect filtering. The
regression test checks both facts: the redirected request loses sensitive
headers and the original mapping does not.

## Failed example

#1039 preserves upload bytes across retries and redirects. `preserve-invariant`
names the outcome and predicts useful counterexamples. It does not represent
the two-time protocol:

```text
capture cursor before first effect
  -> consume body
  -> restore cursor before each repeated effect
  -> fail if capture or restoration is unsafe
```

That protocol remains in free prose inside the binding. Calling it only an
invariant compresses too aggressively. The grammar needs more evidence before
adding a resource-lifecycle production.

## Free prose

All 24 role bindings in the six validation production applications are still
free-text values. One additional obligation is fully residual. The result is
machine-readable structure, not a closed machine-interpretable Product DSL.

This is the main failure risk: broad production names can relabel pull request
prose without preserving enough semantics.

## Decision

The study is promising but does not meet the full success condition.

- It describes unseen changes.
- It predicts useful validation and finds one missing check.
- It separates semantic, architectural, and implementation deltas.
- It fails strong semantic compression for one of five changes.
- Its bindings remain prose.

Do not build a compiler from this grammar. Run another corpus with independent
annotation and test whether narrower role types recur.
