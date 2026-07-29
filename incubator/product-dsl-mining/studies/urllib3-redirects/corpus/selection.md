# Corpus Selection

## Subject

The subject is redirect handling and retry policy in
[`urllib3/urllib3`](https://github.com/urllib3/urllib3). urllib3 is an HTTP
client. Redirects have explicit state, policy, external effects, and observable
failures. The retry object exposes the bounded state that controls them.

The study uses 15 merged pull requests from July 2012 through June 2021. This
period predates common AI-assisted development.

## Rules

Include a pull request when it:

1. was merged;
2. directly changed, reorganized, or tested redirect behavior or its shared
   retry policy; and
3. merged no later than 2021-06-19.

Sort the included changes by merge time. Use the first 10 for discovery. Use
the next 5 for validation. Do not change set membership after grammar mining.

Search supplied candidates. Diff inspection set the final boundary. Search
matches that only mentioned redirects incidentally were excluded.

## Sets

Discovery:

`#85`, `#151`, `#180`, `#243`, `#326`, `#464`, `#481`, `#553`, `#720`,
and `#848`.

Validation:

`#1039`, `#1146`, `#1346`, `#1511`, and `#2272`.

The machine-readable manifest is [`manifest.json`](./manifest.json).

## Sources

GitHub supplies issue, pull request, comment, review, timeline, commit, and file
records. Git supplies the complete source trees named by each pull request's
base and head commit.

Run:

```sh
bun incubator/product-dsl-mining/scripts/collect.ts \
  --study studies/urllib3-redirects
git clone --filter=blob:none https://github.com/urllib3/urllib3.git /tmp/urllib3
```

Source records are preserved in `raw/github/` with endpoint structure intact.
The collector redacts credential-shaped bearer strings and records the
redaction policy in each file. Each normalized change names its base commit,
head commit, and sources.
