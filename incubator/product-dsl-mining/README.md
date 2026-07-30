# Product DSL Mining

This work mines provisional product-change grammars from three historical
15-pull-request corpora: urllib3 redirects/retries, Starlette lifespan, and
React passive effects.

## Result

Recurring change dimensions predict useful evidence, but essential meaning
still escapes into prose. Starlette and React independently show that lifecycle
order is insufficient when identity must continue across phases.

A first generate-and-check probe turns the React relations into an executable
finite contract. It accepts one generated implementation, rejects three
semantic mutants, and returns `unknown` for an unsupported identity claim.

These are candidate grammars for annotation and validation planning. They are
not a final Product DSL.

## Read

1. [`vision.md`](./vision.md)
2. [`findings.md`](./findings.md)
3. [`synthesis.md`](./synthesis.md)
4. [`annotation-guide.md`](./annotation-guide.md)
5. [`studies/urllib3-redirects/`](./studies/urllib3-redirects/)
6. [`studies/starlette-lifespan/`](./studies/starlette-lifespan/)
7. [`studies/react-passive-effects/`](./studies/react-passive-effects/)
8. [`experiments/react-18554/`](./experiments/react-18554/)
9. [`experiments/react-18554-alignment/`](./experiments/react-18554-alignment/)
10. [`experiments/starlette-1213-alignment/`](./experiments/starlette-1213-alignment/)
11. [`petri-net-yawl-projections.md`](./petri-net-yawl-projections.md)
12. [`recursive-product-dsl-composition.md`](./recursive-product-dsl-composition.md)
13. [`virtual-specification-mesh.md`](./virtual-specification-mesh.md)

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
