# Product DSL Mining

This work mines provisional product-change grammars from two historical
15-pull-request corpora: urllib3 redirects/retries and Starlette lifespan.

## Result

Recurring change dimensions predict useful evidence, but essential meaning
still escapes into prose. The Starlette study also shows that lifecycle order
is insufficient when setup, active work, and teardown require the same
execution context.

These are candidate grammars for annotation and validation planning. They are
not a final Product DSL.

## Read

1. [`vision.md`](./vision.md)
2. [`findings.md`](./findings.md)
3. [`synthesis.md`](./synthesis.md)
4. [`annotation-guide.md`](./annotation-guide.md)
5. [`studies/urllib3-redirects/`](./studies/urllib3-redirects/)
6. [`studies/starlette-lifespan/`](./studies/starlette-lifespan/)

Each study keeps its selection rules, normalized corpus, grammar, and
validation report. Raw GitHub records and generated reconstructions are local
caches and are ignored.

## Reproduce

```sh
bun incubator/product-dsl-mining/scripts/collect.ts \
  --study studies/urllib3-redirects
git clone --filter=blob:none https://github.com/urllib3/urllib3.git /tmp/urllib3
bun incubator/product-dsl-mining/scripts/reconstruct.ts \
  --study studies/urllib3-redirects --repository /tmp/urllib3
bun incubator/product-dsl-mining/scripts/verify.ts \
  --study studies/urllib3-redirects
```

Collection needs an authenticated GitHub CLI session. Reconstruction needs the
Git clone because Git is the implementation-history source.
