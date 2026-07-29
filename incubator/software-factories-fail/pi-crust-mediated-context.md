# Pi-Crust: mediated context for durable loops

> Pi-Crust turns Pi from a context-window UX into a durable control loop whose
> current context window is a mediated projection of loop state.

## Function

Pi-Crust is a Pi extension kit for control loops whose canonical state must
outlive a context window:

```text
load durable state
  -> project the relevant context into Pi
  -> receive a structured proposal
  -> mediate its acceptance into canonical state
  -> repeat
```

The context window is a disposable working view, not the place where the work
lives. It can be bounded, reconstructed, or replaced without losing the loop.

## Human interface

Autonomous execution reduces routine review; it does not remove the need for a
human interface. Humans still set intent, change policy, resolve exceptional
ambiguity, investigate drift, and recover failed automation.

The same durable loop may therefore have several drivers:

```text
headless policy for normal operation
  -> Slack or webhook for lightweight escalation
  -> Pi TUI for high-bandwidth intervention
```

Pi-Crust centers the last case: selectively project durable state into the
vanilla Pi TUI, let the operator inspect or correct it with Pi, then mediate the
result back into the loop.

## Boundary

Pi-Crust need not define what every gate means, how every claim is verified, or
how every workflow is modeled. Gates, verifiers, workers, and escalation policy
belong to the particular loop.

It is useful when state must survive sessions, projection must be controlled,
and model output must be mediated before changing canonical state. A normal Pi
session, extension callback, or script remains better when those properties are
unnecessary.

Headless and Slack drivers are compatible consequences. The initial product is
the recurring extension machinery for using Pi TUI as the rich human
intervention surface of a durable control loop.
