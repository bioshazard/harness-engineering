# Starlette #1213 Actual-Patch Alignment Probe

## Question

Does the human-alignment clamp transfer to a second domain and an actual
repository patch without adding Starlette rules to the compiler?

## Seam

The target is
[`Kludex/starlette#1213`](https://github.com/Kludex/starlette/pull/1213).
The pinned base is `d222b87cb4601ecda5d642ab504a14974d364db4`.

The public seam is `TestClient` used as a context manager and for requests.
The product decisions require:

1. startup, requests, and shutdown in one client context to share an event
   loop;
2. startup and shutdown to share one lifespan task; and
3. later contexts and outside requests to receive fresh execution contexts.

[`human-answers.json`](./human-answers.json) contains only plain answers and
selected UI choices. The implementation agent reconstructed those answers and
the candidate questions from historical artifacts; this was not a live human
interview. Formal options live in
[`question-catalog.json`](./question-catalog.json).

## Method

The product-neutral
[`decision-compiler.ts`](../../src/decision-compiler.ts) selects answered
options and generates contract capsules, a validator plan, and a decision
trace. It contains no Starlette, portal, event-loop, or lifespan rules.

The generated candidate is a real patch against the pinned Starlette base.
[`verify.py`](./verify.py) creates isolated Git worktrees and executes one
public integration test against:

- the failing base;
- the generated candidate;
- the historical accepted implementation;
- a mutant that creates a new portal for every request; and
- a mutant that retains a closed portal after context exit.

Each repository state also runs Starlette's existing `test_testclient.py`
asyncio cases.

No Starlette checkout, virtual environment, test log, or other cache is kept in
this repository.

## Result

The generated candidate and structurally different historical implementation
pass. The base and both semantic mutants fail.

This is real behavioral transfer, but not yet proof of infrastructure reuse.
The generic compiler was extracted during this experiment instead of arriving
unchanged from React. Question discovery, formal option generation, candidate
generation, and validation also came from one agent.

See the compact generated
[`receipt.md`](./generated/receipt.md).

## Reproduce

```sh
git clone --filter=blob:none https://github.com/Kludex/starlette.git /tmp/starlette-1213
uv venv --python 3.10 /tmp/starlette-1213/.venv
uv pip install --python /tmp/starlette-1213/.venv/bin/python \
  -e '/tmp/starlette-1213[full]' 'anyio==3.7.1' 'pytest<8' \
  'trio==0.22.2' 'python-multipart==0.0.5'
bun incubator/product-dsl-mining/experiments/starlette-1213-alignment/generate.ts
/tmp/starlette-1213/.venv/bin/python \
  incubator/product-dsl-mining/experiments/starlette-1213-alignment/verify.py \
  --repository /tmp/starlette-1213 \
  --python /tmp/starlette-1213/.venv/bin/python \
  --output incubator/product-dsl-mining/experiments/starlette-1213-alignment/generated/integration-result.json
bun incubator/product-dsl-mining/experiments/starlette-1213-alignment/run.ts
```
