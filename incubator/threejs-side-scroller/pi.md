# What SlopNauts taught us about Pi

SlopNauts supports the main ideas in the
[Pi substrate note](../pi-substrate/README.md) and the
[Pi factory probe](../pi-factory/README.md). It also changes one important
rule.

## Agent Core was enough

The Pi worker has one narrow job. It turns a player request into structured
object data.

The worker does not read or change source files. It does not need shell tools,
an editor, a Pi extension, or a terminal user interface. Agent Core supplies
the model loop and one object tool. The game supplies all other behavior.

This supports the substrate selection rule:

1. Use deterministic game code for known work.
2. Use Agent Core for the small creative step.
3. Do not use Coding Agent only because the host application is complex.

The required Pi layer depends on the worker task, not the size of the host.

## The game is the control plane

Pi proposes an object. The game owns:

- the allowed object format
- size, force, movement, and node limits
- the playtest
- the trusted Three.js compiler
- saved objects and hashes
- replay
- completed-run records

Pi cannot approve its own data or add new behavior types. The game interprets
the accepted data with trusted code.

This is the same factory split on a small scale. Agent state ends with the
model run. Game state continues in SQLite and saved files. A saved object can
run again without Pi.

## A small language can be safer than a sandbox

The Pi factory probe moves coding tools into a dev-box container because the
worker must cause file and shell effects.

SlopNauts does not need those effects. Pi writes no code. It selects and links
six trusted behavior types. The game compiles that data into game behavior.

For this task, a small object language gives a tighter boundary than a general
code sandbox. A sandbox is useful when the task requires general effects. It
is not the default solution for every embedded agent.

## Safety and success are different decisions

The first version allowed an object into the game only when four of six test
runs crossed the gap. That rule made technical sense, but it damaged the game.
Bad objects and funny failures are part of the product.

The final version uses two separate results:

- **Safe:** The object uses allowed data and stays inside all limits. Unsafe
  data does not enter the game.
- **Successful:** The test cube crosses the gap. This result is recorded, but
  it does not block a safe object.

This refines the factory lesson:

> The control plane must own evaluation and the promotion rule. The product
> decides what promotion requires.

Independent evaluation still matters. It does not always need to act as a
pass-or-fail gate. A software build can require passing tests before release.
A game can accept a safe failure because the failure is useful play.

## Shared execution improves evidence

The headless playtest and the live game use the same mechanic runner. This
reduces the chance that the test approves one behavior while the game runs
another behavior.

The playtest is still small. It uses six fixed runs. It does not measure fun,
humor, or all player input. Its result is evidence, not truth.

## Receipts must not control the experience

SlopNauts saves the model, prompt, object data, hash, playtest result, and
completed run. These records help replay and debugging.

The first user interface made these records the main event. The final user
interface hides them under **Technical details**. The player sees the game
loop first:

1. Ask Pi for an object.
2. See the object.
3. Try it.
4. Laugh or retry.

Factory evidence can stay complete without becoming the product.

## Result

SlopNauts shows a small Pi factory inside a game:

```text
player request
  -> Agent Core worker
  -> bounded object proposal
  -> game safety checks
  -> trusted mechanic runner
  -> playtest, save, render, replay
```

The useful pattern is not a large framework. It is a clear split:

- Pi supplies bounded creative judgment.
- The host owns effects, state, rules, and records.
- The product decides which safe results are useful.
