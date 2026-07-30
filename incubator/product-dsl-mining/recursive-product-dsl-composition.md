# Recursive Product DSL Composition

> Status: working synthesis.

## Conclusion

A Product DSL cannot scale as one language or one global model.

It should scale as a hierarchy of small product contracts:

```text
meta-product
├── capability
│   ├── workflow
│   └── component
└── capability
    ├── workflow
    └── component
```

Every non-leaf node is a meta-product relative to its children. It defines
what their composition must accomplish while hiding how each child does it.
The same relationship repeats down to narrow behavioral kernels that can be
checked directly against code.

The scalable architecture is therefore a federation of recursively composable
micro-DSLs, not a monolithic Product DSL.

## Contract capsule

Each node owns a contract capsule with:

- local vocabulary and entities;
- accepted inputs, outputs, and events;
- assumptions required from its environment;
- guarantees exported to its parent;
- local state and transition constraints;
- forbidden outcomes and failure semantics;
- evidence obligations and supported validators; and
- an explicit boundary for unsupported claims.

The capsule exposes only the information required for composition. Internal
states need not escape upward unless a parent invariant refers to them.

```text
parent assumption
  -> child input
  -> child-local behavior
  -> child guarantee
  -> parent-visible outcome
```

A child implementation, generated patch, or entire subordinate product can be
replaced when it preserves this boundary.

## Parent responsibility

A parent does not restate its children's internal DSLs. It constrains their
coordination:

- sequencing and concurrency;
- data and identity passed across boundaries;
- synchronization and cancellation;
- failure propagation and compensation;
- aggregate resource bounds;
- acceptable combinations of child outcomes; and
- invariants that span two or more children.

This is the meta-product role: select, connect, and constrain products that are
otherwise validated independently.

## Recursive validation

Validation proceeds bottom-up:

1. Validate leaf behavior against generated code or runtime evidence.
2. Issue a receipt for each supported leaf claim.
3. Check child guarantees against the assumptions of their parent.
4. Validate parent composition and cross-child invariants.
5. Repeat until the root product claim is supported, violated, or unknown.

```text
code and observations
  -> leaf receipts
  -> capability receipts
  -> product receipts
  -> meta-product receipt
```

A receipt should identify:

- the immutable contract version;
- the exact implementation or artifact checked;
- the projection and validator used;
- the scope and bounds of the check;
- the evidence produced;
- the verdict: `supported`, `violated`, or `unknown`; and
- the child receipts on which it depends.

The root receipt is an evidence argument assembled from subordinate receipts,
not a claim that one validator understood the entire product.

## Formal projections

The hierarchy should also exist in its executable projections.

In a hierarchical Petri-net projection, a parent transition can expand into a
child net. The parent reasons about the child's declared entry, exit, and
failure markings without importing every internal place.

In a YAWL-like orchestration projection, a composite task can contain a child
workflow. The parent coordinates instances, joins, cancellation, retries, and
escalation while the child retains its own workflow semantics.

```text
contract hierarchy
  -> composed behavioral projections
  -> composed orchestration projections
  -> receipt dependency graph
```

The projections need not use one formalism everywhere. A state machine,
property test, type checker, Petri net, trace validator, or human review may
discharge different capsules. Composition occurs through declared contracts
and evidence, not through uniform notation.

## Cross-cutting overlays

Some concerns do not form clean subtrees:

- identity and authorization;
- consistency and transactions;
- privacy and security;
- accessibility;
- latency and capacity;
- observability; and
- end-to-end user experience.

Forcing these into a common ancestor either hides their local effects or
recreates a global DSL. Represent them as overlays attached to every relevant
capsule:

```text
product hierarchy
  + authorization overlay
  + accessibility overlay
  + latency-budget overlay
  -> composed obligations
```

An overlay contributes local obligations and one or more aggregate invariants.
For example, a latency overlay can allocate budgets to children and validate
the end-to-end bound at their parent.

Overlays are still scoped. They should name the nodes and interfaces they
govern rather than becoming universal policy documents detached from
validation.

## Decomposition rules

A useful boundary has:

- a product-relevant outcome;
- a small interface;
- independently checkable guarantees;
- evidence that can be produced without understanding the whole tree; and
- enough stability that parents can depend on it.

Split a capsule when its vocabulary, state space, validator, or authority
differs materially from another part. Keep behavior together when splitting
would make the important invariant uncheckable or require leaking most
internal state across the boundary.

Decomposition follows semantic seams, not repository directories. One module
may implement several capsules, and one capsule may span several modules.

## Failure of composition

Locally valid children do not automatically make a valid parent.

Composition can fail through:

- mismatched assumptions and guarantees;
- identity loss at an interface;
- incompatible timing or resource bounds;
- deadlock between individually live children;
- duplicated or missing ownership;
- cancellation that crosses a child boundary incorrectly; or
- an emergent user-visible outcome absent from every leaf contract.

These are parent or overlay obligations. They are evidence that recursive
decomposition needs explicit composition checks, not reasons to return to a
monolith.

## Relation to generation

The hierarchy constrains LLM generation progressively:

```text
root intent
  -> selected capability contracts
  -> selected workflow contracts
  -> selected implementation contracts
  -> generated code
```

The model receives only the relevant path, neighboring interfaces, and
applicable overlays. This reduces context size and implementation freedom
without pretending that the DSL compiles directly to source.

Generated code is acceptable only when independent validators can build the
required receipt chain. Missing projection coverage remains `unknown`; the
generator cannot reinterpret the contract or its validators.

## Anti-goals

Do not:

- define one grammar containing every product concept;
- mirror the source tree and call it product decomposition;
- expose all child state to make parent validation convenient;
- infer global validity solely from passing leaf checks;
- force every capsule into the same formalism;
- turn cross-cutting overlays into an unbounded policy layer; or
- allow a receipt to conceal unsupported or bounded claims.

## Next probe

Take one mined change and express it as three capsules:

1. a leaf implementation contract;
2. a capability contract that consumes the leaf guarantee; and
3. a meta-product contract with one cross-child invariant.

Generate a conforming implementation and semantic mutants at each boundary.
Then test whether leaf, composition, and overlay validators reject the mutant
at the narrowest responsible layer and produce a traceable receipt chain.

Success would show that constraint and validation compose without requiring a
single model to understand or compile the whole product.
