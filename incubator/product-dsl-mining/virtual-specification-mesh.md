# Virtual Specification Mesh

> Status: working synthesis.

## Thesis

The product canon should not be a monolithic DSL or a manually synchronized
swarm of prose.

It can be a virtual, provenance-aware specification mesh:

```text
human decisions and existing artifacts
                 ↓ mine
     canonical product knowledge graph
                 ↓ route
  smallest applicable formal projections
                 ↓ check
       receipts and counterexamples
                 ↓
     human-readable generated views
```

The knowledge graph aligns meaning, identity, authority, and evidence. It does
not absorb every formal model. Petri nets, TLA+, state machines, SHACL shapes,
property tests, runtime monitors, and other specifications remain native
artifacts referenced through typed semantic endpoints.

The Product DSL becomes a generated interaction and projection interface over
this mesh. It is not the storage model or one universal language.

## Existing product canon

Most products already have a large specification cloud outside their code:

| Artifact | Possible contribution |
| --- | --- |
| planning document | proposed outcome or scope |
| issue or ticket | requested change and acceptance examples |
| ADR | authoritative architectural decision |
| design | interaction and presentation constraints |
| prototype | evidence of possibility |
| test | executable expectation over a bounded seam |
| incident | discovered forbidden behavior |
| telemetry or log | runtime observation |
| source code | current realization |

These artifacts differ in authority and meaning. A prototype does not establish
a requirement. A log does not grant authority. Current code does not
necessarily describe desired behavior.

Today, humans repeatedly reconcile this distributed model. The mesh should
mine it into claims, decisions, evidence, contradictions, and provenance while
preserving those distinctions.

## Semantic and execution planes

The ontology is the semantic and routing plane:

```text
Product
  contains Capability
  governedBy Decision
  constrainedBy Claim
  representedBy SpecificationEndpoint
  supportedBy Receipt
```

External specifications are execution planes:

```text
                 product knowledge graph
                          │
       ┌──────────────────┼──────────────────┐
       ▼                  ▼                  ▼
   Petri net          TLA+ model         SHACL shape
   lifecycle          concurrency        graph structure
       │                  │                  │
       └──────── receipts and counterexamples ────────┘
```

The graph says which product meaning a specification represents, why it has
authority, how it is invoked, and what evidence it produced. The external
formalism supplies the specialized semantics.

## Semantic ports

A semantic port is a typed endpoint through which the graph addresses a
specification or validator.

It should identify:

- the claim, invariant, or question represented;
- its location in the product hierarchy;
- assumptions required and guarantees exported;
- formalism, dialect, and tool version;
- immutable or content-addressed artifact reference;
- inputs, observations, and output verdicts;
- invocation and resource bounds;
- supported, violated, and unknown semantics;
- latest receipt or counterexample;
- authority, provenance, freshness, and exclusions; and
- bridge mappings to neighboring specifications.

Example:

```text
Claim: cleanup precedes replacement
  appliesTo: passive-effect-flush
  representedBy:
    PetriNet: sha256:...
    TLA: sha256:...
    RuntimeMonitor: sha256:...
  supportedBy:
    Receipt: sha256:...
  derivedFrom:
    Decision: phase-order
```

The endpoint is not merely a hyperlink. It is a governed interface between
product meaning and executable semantics.

## Specification bridges

Different specifications can each be internally valid while describing
different products. Connecting them requires explicit bridge artifacts:

```text
TLA state CleanupComplete
  ↔ Petri marking all_released
  ↔ runtime observation release-count == expected
  ↔ product claim "all stale cleanup finished"
```

A bridge declares:

- the terms or observations related;
- direction of abstraction or refinement;
- assumptions under which the mapping holds;
- information deliberately lost;
- a verifier, proof, test, or review method;
- artifact and toolchain identities; and
- its own evidence receipt.

Bridges are versioned first-class artifacts. Changing a model, adapter, or
mapped term can stale their receipts and every dependent product claim.

Without checked bridges, the mesh is a link collection rather than a composed
specification.

## Semantic Web substrate

Existing standards plausibly cover much of the graph layer:

| Standard | Possible role |
| --- | --- |
| [RDF 1.2](https://www.w3.org/TR/rdf12-concepts/) | graph data model and stable identifiers |
| [OWL 2](https://www.w3.org/TR/owl-overview/) | shared vocabulary, equivalence, classification, inference |
| [SHACL](https://www.w3.org/TR/shacl/) | structural graph constraints and validation reports |
| [PROV-O](https://www.w3.org/TR/prov-o/) | entities, activities, agents, derivation, and responsibility |
| SPARQL | graph queries and projection discovery |
| JSON-LD | transport and serialization when useful |

These standards should be evaluated before inventing a proprietary knowledge
graph vocabulary.

They do not replace behavioral projections. Open-world ontology reasoning does
not establish that every effect executed, no link remains, release preceded
acquisition, or a concurrent workflow stays live. SHACL can validate graph
structure, but specialized model checkers and runtime validators still own
temporal, concurrent, identity, and liveness claims.

## Virtual federation

The mesh need not copy every artifact into one database.

Git repositories, issue trackers, design systems, telemetry stores, model
files, and receipt stores may remain authoritative for their native objects.
The virtual graph retains:

- stable semantic identities;
- typed relationships;
- immutable hashes or pinned revisions;
- authority and provenance;
- extracted claims and observations;
- adapters for resolving live artifacts; and
- enough indexed meaning to plan a query or validation.

Detailed projections are generated or fetched on demand. Large traces and raw
logs remain ephemeral unless required for audit or reproduction.

This supports a small canonical graph over a large distributed artifact cloud.

## Prose after the mesh

Prose remains essential for human interaction but stops being canonical state.

It has four roles:

1. source evidence mined into the graph;
2. an alignment surface for unresolved decisions;
3. a generated view for explanation, planning, and review; and
4. historical provenance after it is superseded.

PRDs, ADR summaries, diagrams, test plans, and implementation briefs can be
rendered from the current graph for a particular audience and question.

Humans align through consequences, examples, counterexamples, and small
decisions. They should not author RDF, OWL, SHACL, Petri nets, TLA+, bridge
schemas, or receipt syntax.

## Product hierarchy becomes a hypergraph

Recursive product decomposition remains useful, but formal projections overlap:

```text
capability
  ├── lifecycle projection: colored Petri net
  ├── concurrency projection: TLA+
  ├── structural projection: SHACL
  ├── executable projection: property tests
  ├── operational projection: runtime monitor
  └── human projection: generated scenarios
```

Cross-cutting constraints connect nodes across the decomposition tree. Shared
decisions, identity continuity, security, accessibility, and latency therefore
form a specification hypergraph.

No representation becomes universal. Each port declares exactly which claim
and abstraction it can support.

## Validation flow

```text
1. Resolve product claim and authority.
2. Traverse dependencies and applicable overlays.
3. Discover semantic ports that cover each obligation.
4. Check bridge freshness and assumptions.
5. Execute only the required projections.
6. Bind evidence to immutable artifacts and toolchains.
7. Compose supported, violated, and unknown results.
8. Return a compact receipt or useful counterexample.
```

Missing coverage remains `unknown`. The graph cannot convert an absent
behavioral projection into proof through ontology inference.

## Scale

The mesh should avoid eagerly materializing a shadow product larger than the
implementation:

```text
small canonical graph
  + reusable ontology and bridge vocabulary
  + lazy external projections
  + compact retained receipts
```

Fixed infrastructure can be large only when it amortizes across products.
Case-specific growth should track meaningful claims, boundaries, and
ambiguities rather than source lines or artifact count.

The decisive scaling measure is marginal reuse: a second product should add
mostly decisions, artifact adapters, and genuinely novel semantics. If every
product requires another custom ontology, bridge language, and validator
framework, the mesh has reproduced the original artifact sprawl.

## Anti-goals

Do not:

- create one enterprise ontology containing every product concept;
- ingest every artifact merely because it exists;
- treat links between formal models as semantic composition;
- confuse ontology inference with behavioral proof;
- grant authority based on artifact type alone;
- make RDF, OWL, SHACL, or another formal syntax the human interface;
- retain raw traces when a reproducible compact receipt suffices;
- generate prose and then treat that projection as canonical; or
- require every claim to use the same formalism.

## Next probe

Represent the React #18554 alignment experiment as a virtual mesh:

1. Express its decisions, capsules, relations, artifacts, and receipts as RDF.
2. Generate SHACL shapes for graph integrity and required provenance.
3. Represent the existing bounded validator as one semantic port.
4. Bind its contract, candidate, verifier, and result hashes with PROV-O.
5. Add one mock TLA+ or Petri-net port for the phase-order relation.
6. Define and validate the bridge from its state or marking to the existing
   runtime event relation.
7. Generate the current Markdown receipt from graph queries.
8. Compare custom code, comprehensibility, and marginal machinery with the
   current JSON implementation.

Success means the standards remove custom graph and provenance machinery while
preserving precise behavioral boundaries. Failure means the stack adds
semantic-web ceremony without reducing product-specific code or ambiguity.
