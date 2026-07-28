# Auto-Handoff

Minimal proof that stock Pi can replace automatic compaction with a handoff to
a fresh context.

## Run

```sh
cd incubator/crust
bun install
bun run auto-handoff -- /path/to/target
```

The launcher uses Pi's normal OAuth store with
`openai-codex/gpt-5.4`. Run `/login openai-codex` once if needed.

## Contract

At 125,000 current-context tokens:

1. Finish the current response and all its tool calls.
2. Cancel Pi's automatic threshold or overflow compaction.
3. Start one final model turn with only `write`, using the vendored handoff
   skill.
4. Capture the first Markdown write beneath the OS temporary directory by
   value; do not perform that apparent write.
5. Store the value in `.auto-handoff/objects/`, addressed by SHA-256.
6. Exit Pi. The launcher starts a fresh stock-Pi process carrying only the
   hash.
7. Verify the object and send `<handoff>\n\nProceed.` as the first user
   message.

If the handoff turn does not produce a qualifying write, retry once. A second
failure blocks ordinary input until `/auto-handoff retry` or manual `/compact`.
Manual compaction always remains available.

## Irreducible mechanism

The extension owns five phases: open, first handoff attempt, retry, captured,
and failed. The launcher exists only because lifecycle event contexts cannot
start a fresh Pi session. Its sole protocol is the hash in
`.auto-handoff/next.json`.

The only reused code is [`../../lib/objects.ts`](../../lib/objects.ts), a
bounded content-addressed store already used by Crust. There is no database,
generic state-machine runtime, publish tool, receipt, proposal, or artifact
taxonomy.
