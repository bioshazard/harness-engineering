# Delegation frontier crucible

## Question

Can an operator delegate progressively higher contract-DAG layers without
returning to routine source review?

## First failure

The first authority lock pinned the whole DAG. This protected semantics but
made progressive delegation impossible: any descendant contract change needed
operator reapproval.

## Revised control

The operator now pins contracts at and above a frontier. A delegation grant
controls descendants by:

```text
root capsules
allowed capsule kinds
allowed projection shapes
allowed observed effects
approved environment
```

The initial todo frontier pins product, capability, and operation contracts.
Agents own module, implementation, and code realization beneath each operation.

Fresh evidence cannot alter a pinned operation contract. A new network effect
also exceeds the local-filesystem grant even when all behavioral checks pass.
Runtime-environment drift retracts delegation.

## Raising the frontier

The capability originally had no executable composition oracle. The probe added
one lifecycle trace:

```text
add two -> rename one -> complete the other -> list -> reload
```

It checks stable identities and operation locality across composition. With
that oracle pinned at capability level, the operator can delegate operation
contracts and everything below them.

The frontier cannot yet rise to product level. The product node contains human
approval but no executable outcome oracle. The verifier rejects a grant rooted
at capability:

```text
delegate.product-realization has no executable approved ancestor
```

## Result

Confidence is necessary but insufficient for greater delegation. The target
ancestor must contain an executable oracle strong enough to detect unacceptable
descendant behavior.

```text
confidence + ancestor oracle + bounded authority
  -> frontier may rise

drift | novelty | missing oracle
  -> frontier descends or escalation occurs
```

This makes the DAG a control and recovery structure rather than only a
traceability structure.

## Honest limits

- The lifecycle oracle covers one consequential trace, not every sequence.
- Effect observation recognizes filesystem and network authority only.
- The environment monitor observes the Bun major version only.
- The protected authority lock remains an operational assumption.
- No evidence yet shows a fresh human can recover drift faster from this DAG
  than from source.
