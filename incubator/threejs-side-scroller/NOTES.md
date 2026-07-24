# SlopNauts

SlopNauts is a small Pi-powered side-scroller.

The player asks Pi to make an object. Pi defines its shape and behavior. The
game adds the object while it runs. The object can help, fail, or look silly.

## Run the demo

```sh
bun install
bun run dev
```

Use `A` and `D` to move. Use `Space` to jump. Reach the ring.

## What Pi can do

Pi has one tool. The tool accepts:

- shapes: box, sphere, cylinder, cone, and torus
- inputs: game start and player contact
- delay steps
- outputs: add a surface, push the player, or move a surface

Pi cannot use the filesystem, shell, database, browser, network, or source
files.

## What the game checks

The game rejects unsafe or invalid data. It checks:

- unknown fields
- duplicate node IDs
- missing links
- loops
- output-to-output links
- limits for shape size, force, movement, surfaces, and node count

The game then runs six small playtests. The playtest result does not block the
object. A safe object can appear even when it does not cross the gap. This makes
failed and funny objects part of the demo.

The same mechanic code runs the playtests and the live object. The game saves
the prompt, model, object data, hash, playtest result, and completed run.

## Check the live examples

```sh
bun run check-demo
```

A live `openai-codex/gpt-5.4` run made:

- `luminous-span`: a fixed surface; 6 of 6 playtests passed
- `spring-arc`: a push and a moving surface; 6 of 6 passed
- `approach-ferry`: a moving surface; 6 of 6 passed

## Demo limit

This demo has one gap, one Pi worker, and six behavior types. It is not a game
engine. It is enough to test the main loop: ask, build, play, laugh, retry.
