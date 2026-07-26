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

The worker interface is the Pi adapter seam:

```ts
worker({ runId, intent }) -> proposal payload
```

The default tests use deterministic workers. `createPiProposalWorker` is the
live adapter: Pi gets one `submit_proposal` tool and no filesystem, shell,
skills, context files, or decision authority.

## Demonstrated behavior

- Both drivers consume the same durable State and exact proposal.
- Headless Policy can accept without an operator.
- An undecidable proposal remains durably `awaiting_decision`.
- A new process can attach an interactive driver and decide that proposal.
- Resume does not rerun the worker or regenerate the proposal.
- Revision compare-and-swap rejects a stale competing driver.
- Proposal payload hashes are revalidated when State is loaded.
- A live Pi session can use existing `openai-codex` OAuth, submit one typed
  proposal, and terminate.
- OAuth stays in Pi's auth store. It is never copied into durable Run state.

The TUI is therefore one decision adapter. It is not workflow authority.
Headless operation makes operator participation asynchronous rather than
pretending uncertainty disappeared.

## Run

```bash
bun install --frozen-lockfile
bun run typecheck
bun test
```

Live, using `~/.pi/agent/auth.json` and `openai-codex/gpt-5.4`:

```bash
bun run test:live
```

Override the credential file with `PI_AUTH_PATH`. The command prints proposal
and decision evidence, never authentication material.

The 2026-07-26 live run reached `accepted`: Pi emitted one structured proposal,
SQLite recorded its hash and identity, then the separate headless policy
decided it.

## Non-claims

This probe has one state, one proposal schema, and one decision. It does not
implement Crust's Pocock workflow, general receipts, artifact storage,
substantive automatic Evaluation, queues, multi-process leasing, or promotion.

Those features should be added only when a concrete next experiment requires
them.
