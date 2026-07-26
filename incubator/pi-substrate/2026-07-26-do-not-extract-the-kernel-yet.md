# Do Not Extract the Kernel Yet

> Date: 2026-07-26
>
> Status: working conclusion.

## Current understanding

Pi runs bounded agent work. A host decides what happens next.

The incubator examples explore different host control:

- Hello World separates Proposal, authority, Effect, Observation, and verdict.
- Dependency Upgrade steers from child verification evidence.
- Email Review-and-Send binds authority to one reviewed artifact.
- Podcast Producer demonstrates workflow steering without claiming a complete
  Goal System.
- Crust adds durable workflow State, locked composition, and operator control.
- Pi Factory demonstrates one isolated Pi worker and effect boundary.

These examples share questions and distinctions. They do not yet demonstrate
one shared runtime implementation.

## Correction

It is premature to infer an exo-harness kernel, universal state-machine runtime,
or hierarchy engine from the recurring vocabulary.

A generic state/event/command loop already resembles existing workflow,
state-machine, actor, and effect runtimes. Domain authority and Evaluation
cannot become real merely because a generic kernel gives them type names.

`pi-substrate` is useful because it assigns clear roles to Pi packages. Its
stability does not prove that another runtime layer is required.

## Practical direction

Treat software initialization and change management as another concrete
example:

```text
Pi performs bounded agent work.
The host preserves authoritative software-change State.
Independent evidence changes what the host does next.
```

Build the smallest useful probe. Compare it with the existing examples.

Extract shared code only when repeated implementations create clear reuse
friction. Until then, preserve the recurring control distinctions as a theory
and review lens, not a speculative kernel.
