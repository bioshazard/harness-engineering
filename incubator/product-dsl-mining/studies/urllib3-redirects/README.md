# urllib3 Redirect and Retry Study

This study mines product-change forms from 15 urllib3 pull requests merged from
2012 through 2021.

Read:

1. [`corpus/selection.md`](./corpus/selection.md)
2. [`grammar.json`](./grammar.json)
3. [`corpus/normalized-changes.json`](./corpus/normalized-changes.json)
4. [`validation.md`](./validation.md)
5. [`contract-model-comparison.md`](./contract-model-comparison.md)

Reproduce:

```sh
bun incubator/product-dsl-mining/scripts/collect.ts \
  --study studies/urllib3-redirects
git clone --filter=blob:none https://github.com/urllib3/urllib3.git /tmp/urllib3
bun incubator/product-dsl-mining/scripts/reconstruct.ts \
  --study studies/urllib3-redirects --repository /tmp/urllib3
bun incubator/product-dsl-mining/scripts/verify.ts \
  --study studies/urllib3-redirects
```
