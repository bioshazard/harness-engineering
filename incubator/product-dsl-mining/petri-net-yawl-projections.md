# Petri Nets and YAWL as Product DSL Projections

> Status: working synthesis.

## Conclusion

Petri nets and YAWL should not replace the layered Product DSL.

They can provide two executable projections:

```text
layered Product DSL
  -> Petri-net behavioral projection
  -> YAWL-like orchestration projection
  -> evidence-backed conformance receipt
```

The Petri-net projection asks whether candidate behavior is permitted. The
YAWL-like projection asks whether generation and validation are coordinated
correctly.

## Petri-net projection

A Petri net supplies exact execution semantics for places, transitions, tokens,
enabling conditions, and transition firing. It represents concurrency and
nondeterminism directly.

The mined product-change relations have plausible projections:

| Product relation | Petri-net projection |
| --- | --- |
| trigger | input place that enables a transition |
| guarded transition | required input tokens |
| state or outcome | place or marking |
| effect | transition firing |
| lifecycle phase | token movement through phase places |
| bounded retry | token or counter consumption |
| release before acquire | barrier between phase transitions |
| missing path | dead transition or unreachable required marking |
| illegal outcome | reachable forbidden marking |
| resource leak | residual token or boundedness failure |
| deadlock | nonterminal marking with no enabled transition |

This gives the Product DSL a formal target without requiring it to generate
source code:

```text
product constraint
  -> allowed markings and firing sequences
  -> candidate trace projection
  -> supported | violated | unknown
```

Useful analysis questions include:

- Is every required outcome reachable?
- Is a forbidden marking reachable?
- Can required transitions remain live?
- Can resource tokens grow without a declared bound?
- Can the system reach a nonterminal deadlock?

## Identity and extensions

Ordinary Petri-net tokens are indistinguishable. That is insufficient for the
identity obligations found independently in Starlette and React.

Those obligations require tokens that preserve domain identity:

```text
Starlette:
  setup event loop == request event loop == teardown event loop

React:
  structurally unmounted fiber
    -> same fiber owns deferred cleanup
    -> cleanup completes
```

Colored Petri nets can carry identities and values. Other relations may require
other extensions:

| Required meaning | Likely extension |
| --- | --- |
| subject or resource identity | colored tokens |
| deadlines and delays | timed nets |
| scheduler priority | prioritized nets |
| absence guards | inhibitor arcs or an explicit complementary place |
| product hierarchy | hierarchical or composed nets |

Each extension increases expressiveness and can reduce analyzability. Use the
smallest net class that preserves the claim.

## Relation to the React probe

The React #18554 validator is close to a handwritten bounded Petri-net
analysis:

```text
pending releases
  -> every stale effect released
  -> acquisitions enabled
  -> every replacement acquired
  -> original links detached
```

Its adversarial outcomes have direct net interpretations:

- retained-chain mutant: the final marking still contains a `linked` token;
- interleaving mutant: acquisition fires before the release barrier;
- dropped-sibling mutant: the required terminal marking is unreachable; and
- unsupported context identity: the chosen token model cannot represent the
  claim.

Replacing the handwritten enumerator with a small colored Petri-net projection
would test whether the formalism improves clarity, reuse, and mutant
localization.

## YAWL-like orchestration projection

[YAWL](https://yawlfoundation.github.io/) means Yet Another Workflow Language.
It takes Petri nets as a starting point and adds direct semantics for workflow
patterns that are awkward in ordinary or colored nets:

- multiple task instances;
- generalized OR-joins;
- cancellation regions; and
- composite tasks and hierarchical workflows.

These patterns fit the outer software-factory harness:

| Factory behavior | YAWL-like pattern |
| --- | --- |
| generate several candidate patches | multi-instance task |
| run applicable validators concurrently | conditional parallel branches |
| combine evidence that can still arrive | generalized OR-join |
| accept one candidate | selected transition |
| terminate losing work | cancellation region |
| retry, repair, or request review | alternate workflow |
| compose capability-level work | composite task |

A generalized OR-join waits for another branch only when that branch can still
produce a result. This matters when validation branches are conditional and
some evidence is structurally impossible for a candidate.

## Division of responsibility

The layers answer different questions:

```text
Product DSL
  What must remain true?

Petri-net projection
  Which states, transitions, and concurrent traces satisfy it?

YAWL-like projection
  Is generation, validation, cancellation, and escalation coordinated safely?

Evidence adapters
  What did this exact source, executable, model, or runtime observation show?

Contract DAG
  Which claims depend on which evidence and authority?

Receipt
  What was checked, against which immutable artifacts, with what result?
```

The contract DAG is static obligation and evidence structure. Petri nets and
YAWL describe dynamic execution. Neither subsumes the other.

## Soundness boundary

Workflow soundness is not product correctness.

A YAWL-like checker can establish that:

- the workflow can complete;
- branches synchronize correctly;
- tasks are not structurally dead; and
- canceled work cannot continue.

It cannot establish that a candidate preserves resource identity or detaches
every effect. Those claims belong to the inner product and behavioral
projections.

Likewise, Petri-net reachability can become impractical for large systems. A
single global application net would recreate the state-space problem in a new
notation.

Prefer:

- small nets at consequential transition kernels;
- bounded abstractions with explicit exclusions;
- one projection per contract capsule;
- composition through the contract DAG; and
- `unknown` when no sound projection covers a claim.

## Anti-goals

Do not:

- adopt YAWL vocabulary as the Product DSL;
- turn the complete repository into one Petri net;
- treat a reachable example as universal conformance;
- treat workflow completion as product validity;
- erase identity by using uncolored tokens;
- add advanced net extensions before a mined relation requires them; or
- let the candidate implementation rewrite its governing net or validator.

## Next probes

1. Encode the React #18554 finite contract as a small colored Petri net.
2. Replay the accepted candidates and three mutants as firing traces.
3. Compare clarity and mutant localization with the handwritten validator.
4. Model a factory run with parallel candidate generation, conditional
   validators, an OR-join, cancellation, repair, and human escalation.
5. Keep the Petri-net behavioral verdict distinct from YAWL workflow soundness
   and contract-DAG evidence support.

The useful outcome is not a universal process language. It is a set of narrow,
formal projections that constrain LLM implementation freedom and independently
check the claims each projection can represent.
