# Pi Crust driver probe

> Status: runnable probe. This is not a Crust replacement or a general
> headless factory.

## Question

Can one Crust-like proposal state use either an interactive driver or a
headless policy without moving authority into a Pi session?

## Shape

```text
durable SQLite run
  awaiting_proposal
    -> bounded worker returns structured payload
  awaiting_decision
    -> interactive driver: accept | reject | pause
    -> headless policy:    accept | reject | pause
  accepted | rejected
```

The worker interface is the future Pi adapter seam:

```ts
worker({ runId, intent }) -> proposal payload
```

Pi is deliberately not invoked in this probe. The uncertain question is driver
equivalence, not model execution.

## Demonstrated behavior

- Both drivers consume the same durable State and exact proposal.
- Headless Policy can accept without an operator.
- An undecidable proposal remains durably `awaiting_decision`.
- A new process can attach an interactive driver and decide that proposal.
- Resume does not rerun the worker or regenerate the proposal.
- Revision compare-and-swap rejects a stale competing driver.
- Proposal payload hashes are revalidated when State is loaded.

The TUI is therefore one decision adapter. It is not workflow authority.
Headless operation makes operator participation asynchronous rather than
pretending uncertainty disappeared.

## Run

```bash
bun install --frozen-lockfile
bun run typecheck
bun test
```

## Non-claims

This probe has one state, one proposal, and one decision. It does not implement
Pi, Crust's Pocock workflow, proposal schemas, receipts, artifact storage,
automatic Evaluation, queues, multi-process leasing, or promotion.

Those features should be added only when a concrete next experiment requires
them.
