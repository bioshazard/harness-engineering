# Corpus Selection

## Subject

The subject is ASGI application lifespan in
[`Kludex/starlette`](https://github.com/Kludex/starlette), formerly
`encode/starlette`.

Lifespan coordinates startup, application availability, shutdown, failure
signaling, resource ownership, and test execution context. It is independent
of the urllib3 retry domain.

The study uses 15 merged pull requests from October 2018 through July 2021.
This period predates common AI-assisted development.

## Rules

Include a pull request when it:

1. was merged;
2. directly changed, reorganized, tested, or documented lifespan behavior; and
3. merged no later than 2021-07-15.

Sort included changes by merge time. Use the first 10 for discovery and the
next 5 for validation. Freeze membership before grammar mining.

Discovery:

`#98`, `#134`, `#165`, `#225`, `#348`, `#401`, `#405`, `#451`, `#488`,
and `#799`.

Validation:

`#1055`, `#1157`, `#1213`, `#1227`, and `#1110`.

The set deliberately includes architecture-only, test-only, and
documentation-only changes. This tests delta classification instead of
selecting only feature additions.

## Sources

GitHub supplies issue, pull request, comment, review, timeline, commit, and file
records. Git supplies complete base and head trees.

Source records retain endpoint structure and use the shared documented
credential-string redaction policy.
