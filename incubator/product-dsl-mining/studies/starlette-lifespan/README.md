# Starlette Lifespan Study

This independent corpus study mines lifecycle change forms from 15 Starlette
pull requests merged from 2018 through 2021.

It does not import the urllib3 grammar. The common annotation guide and
collection/reconstruction scripts are reused. The same analyst annotated both
corpora, so this is not an inter-annotator replication.

Read:

1. [`corpus/selection.md`](./corpus/selection.md)
2. [`grammar.json`](./grammar.json)
3. [`corpus/normalized-changes.json`](./corpus/normalized-changes.json)
4. [`validation.md`](./validation.md)

Reproduce:

```sh
bun incubator/product-dsl-mining/scripts/collect.ts \
  --study studies/starlette-lifespan
git clone --filter=blob:none https://github.com/Kludex/starlette.git /tmp/starlette
bun incubator/product-dsl-mining/scripts/reconstruct.ts \
  --study studies/starlette-lifespan --repository /tmp/starlette
bun incubator/product-dsl-mining/scripts/verify.ts \
  --study studies/starlette-lifespan
```
