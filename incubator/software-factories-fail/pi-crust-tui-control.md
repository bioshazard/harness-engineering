# Pi-Crust: TUI projection and control

Pi-Crust leaves Pi's ordinary agent loop intact while placing a durable context
state machine around it.

```text
durable context state machine
  -> project relevant state into model context
  -> run an ordinary Pi turn
       -> normal tool call: execute through Pi
       -> control tool call: propose a state transition
       -> text response: end the turn
  -> mediate any proposed transition
  -> persist accepted state
```

The durable machine owns workflow state and transition rules. The context
window contains a temporary projection assembled with system instructions,
selected history, and current user input. It is a working view, not canonical
state.

## Two control paths

Natural language travels through the model:

```text
user input -> model -> control tool -> transition proposal
```

Slash commands provide direct operator control:

```text
/status
/pause
/resume
/approve
/reject
/project
/history
```

```text
/command -> operator-authorized control operation
```

Slash commands do not require the model to interpret operator intent. They are
the explicit control-plane path exposed inside the same TUI.

## Result

The vanilla Pi TUI becomes both:

1. A conversational projection of the durable loop.
2. A precise operator console for inspecting and controlling it.

Normal tools remain Pi tools. Control tools request transitions. Slash commands
exercise operator authority directly. Text alone does not silently mutate
workflow state.
