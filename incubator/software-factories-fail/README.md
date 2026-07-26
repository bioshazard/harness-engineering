# Program Design and Human Review

> Status: working hypothesis.
>
> This note uses the main writing principles in ASD-STE100 Issue 9. It uses
> short sentences, active voice, and consistent terms. It is not a certified
> ASD-STE100 compliance assessment.

## Question

Why does a human think that a pull request has a good design?

Automated checks give evidence about current behavior. They do not fully
predict the cost of a future change.

## Constraint systems

A software factory can use strong constraints:

- unit tests;
- acceptance tests;
- quality metrics;
- mutation tests;
- test coverage;
- static analysis; and
- quality assurance procedures.

These constraints can find many known failure types. They can give high
confidence in observable behavior.

They do not fully answer these questions:

- Does the behavior belong in this module?
- Does one module own each important rule?
- Must callers know implementation details?
- Will one future change require edits in many places?
- Does the change improve or damage the system structure?

Mutation tests show whether tests detect selected code changes. They do not
show whether the design localizes a future change.

## Theory of the system

A human reviewer keeps a partial theory of the system.

This theory explains:

- what each module does;
- what each module owns;
- which interfaces connect the modules;
- which invariants each module guarantees;
- where state changes;
- where external effects occur; and
- which concepts must change together.

A good pull request fits this theory or improves it. A bad pull request makes
the theory less accurate, less simple, or less useful.

The theory is not one complete diagram. It is a set of small views for
different questions.

## The AST is not the theory

An abstract syntax tree (AST) represents source syntax.

A reviewer can select AST nodes and treat them as one module. This works only
when syntax and conceptual ownership have the same shape.

They often have different shapes:

- one module can span many files;
- one module can span more than one process;
- one file can contain many modules;
- runtime dispatch can hide call relationships; and
- an invariant can have no explicit syntax node.

The AST supplies evidence for the system theory. It does not contain the full
theory.

## Module

A **module** has one interface and one implementation.

The interface includes all facts that a caller must know. These facts include:

- inputs and outputs;
- invariants;
- required call order;
- error modes;
- configuration;
- performance limits; and
- visible effects.

A module has **locality** when one conceptual change stays mainly inside that
module.

An implementation pattern does not define the module. A factory pattern is an
implementation choice. The owned behavior defines the module.

For example:

```text
ProvisionResource
  purpose: turn one approved request into one deployed resource
  interface: provision(request) -> result
  owns: idempotency, operation order, and rollback
  effects: create infrastructure and record an audit event
  invariant: one request creates at most one resource
```

This description is more useful than a list of classes or patterns.

## Views of the system

The system theory can use these graph views:

| View | Question |
| --- | --- |
| Containment | Where does the implementation exist? |
| Dependency | Which modules know each interface? |
| Control flow | Which operation calls the next operation? |
| Data flow | How does information change form? |
| Effects | Where does authoritative state change? |
| Invariants | Which module guarantees each fact? |
| Change coupling | Which parts must change together? |

One tree cannot show all these relationships. The useful representation is a
set of related graph projections.

## Human change simulation

A human reviewer does not only simulate current execution. The reviewer also
simulates a possible future change.

The reviewer uses this process:

1. Select one changed domain fact.
2. Find the module that owns the fact.
3. Find each interface that exposes or assumes the fact.
4. Follow related state transitions and effects.
5. Find where the change propagation stops.

A localized design gives this result:

```text
changed fact
  -> owning module
    -> one affected interface
  -> stop
```

A scattered design gives this result:

```text
changed fact
  -> route
  -> database flag
  -> user interface condition
  -> background worker
  -> notification
  -> many unrelated tests
```

The second result is shotgun surgery. Each function can have low complexity.
The system can still have poor locality.

## Working hypothesis

Human design review estimates semantic change propagation.

A reviewer thinks that a pull request has a good design when:

- the change has a clear owning module;
- the module has a small interface;
- the interface states the necessary facts;
- implementation details stay behind the interface;
- effects and invariants have clear owners; and
- likely future changes stop at narrow seams.

Automated constraints evaluate execution evidence. Human review also evaluates
the system theory and future change cost.

## Candidate design artifact

A program-design diff can show more than files and call stacks.

It can show a module-map diff:

```diff
+ module: ProvisionResource
+ purpose: realize one approved resource request
+ interface: provision(request) -> result
+ owns: idempotency, operation order, rollback
+ effects: infrastructure creation, audit event
+ depends on: ResourceStore, InfrastructurePort
+ invariant: at most one resource for each request
```

It can also show a predicted change path:

```text
future change: allow approval before payment capture
owner: OrderApproval
affected interfaces: OrderApproval, Payment
expected stop point: Payment adapter
```

This artifact does not prove that the design is good. It makes the design
claim small enough for a human to inspect.

## Small probe

Select one completed pull request.

Produce these artifacts:

1. an AST diff;
2. a file-tree diff;
3. a call-tree diff;
4. a module-map diff; and
5. two predicted future-change paths.

Ask a reviewer to judge the design without the implementation diff. Then let
the reviewer inspect the implementation.

Record:

- which artifact found each design concern;
- which concern required source inspection;
- which predicted path was incorrect; and
- which missing relationship caused the error.

The probe tests this question:

> What is the smallest representation that lets a human judge change locality
> without reading the complete implementation?

## Source

Dex Horthy, [Why Software Factories Fail](https://github.com/humanlayer/advanced-context-engineering-for-coding-agents/blob/main/wsff.md).

See the [official ASD-STE100 Issue 9](https://www.asd-ste100.org/assets/files/ASD-STE100_ISSUE9.pdf).

## Current probe

[Executable Product Stack](./executable-product-stack.md) is the canonical
model for hierarchy, obligations, tool evidence, receipts, humans, and agents.

[Contract DAG](./contract-dag.md) is the canonical executable structure:
hierarchical views, typed tool projections, exact evidence, and trust.

[Adversarial Validation](./adversarial-validation.md) makes the conjecture
falsifiable and records the human evidence still missing.

[Theory Graphs](./formalization.md) defines a small formal model.

[Change Translation](./change-translation.md) defines the human work that
selects a product mismatch, an operational claim, an owner, and a bounded
change path.

[Contract Capsules](./contract-capsules.md) defines compositional contracts,
implementation freedom, and assurance levels.

[Agent Implementation and Conformance](./implementation-conformance.md)
defines how an independent checker can evaluate agent-written code without
prescribing its private implementation.

[Tool Projections](./tool-projections.md) places the existing formal, testing,
policy, interface, structure, and runtime tools in the capsule model.

The [Coffee theory-diff prototype](./prototype/) compares the Coffee baseline
with an existing-card-merge candidate. It tests deterministic extraction before
the incubator adds a general graph system.

The [contract-managed todo CLI](./eg/todo-cli/) realizes the contract DAG from
one approved product boundary through typed projections, Bun code, and receipts.
Its [delegation crucible](./eg/todo-cli/delegation-crucible.md) tests a movable
operator frontier, bounded effects, drift retraction, and the executable-oracle
floor for raising delegation.

## Reflection

Factories fail when passing checks substitutes for a shared theory of what code
owns and where change must stop. These notes recover that theory as explicit
claims with scoped evidence, not as one universal model. The Coffee probes
support the technical premise, but they do not show that the projection improves
human review. The next useful evidence must come from reviewers, not another
adapter.
