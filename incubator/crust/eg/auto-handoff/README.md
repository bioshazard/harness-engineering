# Auto-Handoff

> Status: runnable minimal example.

## Question

Can a standard Pi TUI preserve useful continuity by replacing automatic
compaction with a fresh-session handoff at a known context-quality boundary?

Auto-Handoff governs context turnover only. It does not understand whether the
work is correct, complete, or vertically sliced.

## Control

Use current context occupancy, not cumulative token spend:

```text
OPEN
  -> context usage >= 125,000 tokens
  -> finish the current tool batch
  -> HANDOFF_RUNNING
  -> fresh session
  -> OPEN
```

If the threshold is crossed by a text-only response, transition at turn end.
If it is crossed during tool use, finish every tool call emitted by that
assistant response, append their results, and prevent another ordinary model
call.

Auto-Handoff replaces Pi's automatic threshold and overflow compaction. Manual
`/compact` remains an operator-controlled escape hatch.

## Handoff turn

The saturated session gets one special final turn under the existing handoff
skill. Only an intercepted `write` capability is active.

The first normalized Markdown write beneath the operating system's temporary
directory is the handoff value:

```text
HANDOFF_RUNNING
  + first $TMPDIR/**/*.md write
  = accepted handoff
```

The apparent temporary write is not performed. Auto-Handoff captures its
content, stores it atomically at:

```text
.auto-handoff/objects/<sha256>.md
```

and returns an ordinary successful write result. The extension exits stock Pi
after capture. The launcher consumes the marker and starts a fresh stock-Pi
process with only the hash in `AUTO_HANDOFF_SEED_HASH`; the extension records
only that hash in custom session metadata.

## Fresh context

Auto-Handoff resolves the immutable object and sends one visible first user
message:

```text
<full handoff Markdown>

Proceed.
```

The handoff is inherited working context, not system authority.

## Failure

If the handoff turn returns without a qualifying write, reprompt once. A second
failure enters `HANDOFF_FAILED`, blocks ordinary model turns, and offers:

- `/auto-handoff retry`
- manual `/compact`

Auto-Handoff never silently resumes the saturated session or falls back to
automatic compaction.

## Deliberate limits

Version one has no SQLite, proposal protocol, receipts, artifact taxonomy,
generic state-machine runtime, or semantic work-slice evaluation. One atomic
content-addressed file and one Pi session binding are sufficient.

The only shared implementation is the bounded content-addressed store in
[`../../lib/objects.ts`](../../lib/objects.ts). Auto-Handoff uses `put` to
capture Markdown and `getByHash` to seed a fresh session. Its state and Pi
control flow remain local to this example.

The fixed 125,000-token threshold assumes a model with enough remaining context
for the handoff turn. Version one should reject an incompatible context window
rather than invent proportional threshold policy.

## Run

From `incubator/crust`:

```sh
bun install
bun run auto-handoff -- /path/to/target
```

The launcher explicitly loads only this extension while retaining stock Pi's
normal tools, skills, context files, and prompt templates. It selects provider
`openai-codex` and model `gpt-5.4`, using Pi's normal OAuth store. If needed,
open Pi once and run `/login openai-codex`.

For a short manual probe:

```sh
AUTO_HANDOFF_THRESHOLD_TOKENS=1000 bun run auto-handoff -- /path/to/target
```

The production default remains 125,000.

## Demonstration

A useful probe should establish:

- ordinary Pi behavior below 125,000 tokens;
- no new ordinary model call after the threshold boundary;
- completion of the current tool batch;
- capture of only the first temporary-directory Markdown write;
- immutable storage and hash verification;
- exactly one automatic retry;
- fail-closed recovery after the second failure;
- fresh-session metadata containing only the handoff hash;
- a visible handoff plus `Proceed.` as the first user message;
- preservation of manual `/compact`; and
- cancellation of automatic Pi compaction.

Any later maturity should begin with another concrete failure or desired
behavior, not by extending this example into a general workflow kernel.
