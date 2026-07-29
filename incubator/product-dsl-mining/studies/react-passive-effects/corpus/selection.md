# Corpus Selection

## Subject

The subject is passive effect scheduling and cleanup in
[`react/react`](https://github.com/react/react), formerly `facebook/react`.

Passive effects coordinate deferred setup, active component use, cleanup,
re-entrant updates, scheduler priority, and test observation. This domain can
independently test the provisional acquire/use/release relation.

The study uses 15 merged pull requests from February 2019 through March 2020.
This period predates common AI-assisted development.

## Rules

Include a pull request when it:

1. was merged;
2. directly changed, guarded, tested, or reorganized passive effect scheduling
   or cleanup behavior; and
3. merged no later than 2020-03-16.

Candidates were found by searching merged React pull requests for `useEffect`,
`passive effects`, `layout effect`, and `cleanup effect`. Sort included changes
by merge time. Use the first 10 for discovery and the next 5 for validation.
Freeze membership before grammar mining.

Discovery:

`#14799`, `#15180`, `#15650`, `#15763`, `#16215`, `#16257`, `#16713`,
`#16714`, `#17347`, and `#17925`.

Validation:

`#17947`, `#18030`, `#18096`, `#18307`, and `#18322`.

The set deliberately includes behavioral fixes, warnings, feature-flag
separation, test changes, and an implementation-only state move. This tests
delta classification rather than selecting only feature additions.

## Sources

GitHub supplies issue, pull request, comment, review, timeline, commit, and file
records. Git supplies complete base and head trees.

Source records retain endpoint structure and use the shared documented
credential-string redaction policy.
