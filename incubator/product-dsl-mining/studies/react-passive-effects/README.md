# React Passive Effects Study

This independent corpus study mines effect-lifecycle change forms from 15
React pull requests merged from 2019 through 2020.

It does not import either earlier grammar. The common annotation guide and
collection/reconstruction scripts are reused. The same analyst annotated all
three corpora, so this is not an inter-annotator replication.

Read:

1. [`corpus/selection.md`](./corpus/selection.md)
2. [`grammar.json`](./grammar.json)
3. [`corpus/normalized-changes.json`](./corpus/normalized-changes.json)
4. [`validation.md`](./validation.md)

Reproduce:

```sh
bun incubator/product-dsl-mining/scripts/collect.ts \
  --study studies/react-passive-effects
git clone --filter=blob:none https://github.com/react/react.git /tmp/react
bun incubator/product-dsl-mining/scripts/reconstruct.ts \
  --study studies/react-passive-effects --repository /tmp/react
bun incubator/product-dsl-mining/scripts/verify.ts \
  --study studies/react-passive-effects
```
