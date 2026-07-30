import type {
  ContractCapsule,
  DecisionId,
  GeneratedBundle,
  HumanDecision,
  HumanSession,
  LayeredContract,
  Relation,
  ValidatorCheck,
} from "./types.ts";

const generatorId = "alignment-clamp-compiler-v1";

function decision(
  session: HumanSession,
  id: DecisionId,
): HumanDecision {
  const matches = session.decisions.filter((item) => item.id === id);
  if (matches.length !== 1) {
    throw new Error(`Expected exactly one ${id} decision`);
  }
  return matches[0];
}

function assertChoice(
  item: HumanDecision,
  allowed: HumanDecision["choice"][],
): void {
  if (!allowed.includes(item.choice)) {
    throw new Error(
      `Decision ${item.id} has incompatible choice ${item.choice}`,
    );
  }
}

function candidateSource(
  phaseChoice: HumanDecision["choice"],
  scopeChoice: HumanDecision["choice"],
  identityChoice: HumanDecision["choice"],
): string {
  const collection =
    scopeChoice === "every-reachable-effect"
      ? `    let effect = batch.firstEffect;
    while (effect !== null) {
      effects.push(effect);
      effect = effect.nextEffect;
    }`
      : `    if (batch.firstEffect !== null) {
      effects.push(batch.firstEffect);
    }`;

  const execution =
    phaseChoice === "global-release-barrier"
      ? `    for (const effect of effects) {
      if (effect.hasRelease) {
        observe({ phase: "release", effectId: effect.id });
      }
    }
    for (const effect of effects) {
      if (effect.hasAcquire) {
        observe({ phase: "acquire", effectId: effect.id });
      }
    }`
      : `    for (const effect of effects) {
      if (effect.hasRelease) {
        observe({ phase: "release", effectId: effect.id });
      }
      if (effect.hasAcquire) {
        observe({ phase: "acquire", effectId: effect.id });
      }
    }`;

  const detachment =
    identityChoice === "original-effect-objects"
      ? `    for (const effect of effects) {
      effect.nextEffect = null;
    }`
      : `    // Observable callback equivalence does not require mutating originals.`;

  return `import type {
  EffectCandidate,
  EffectNode,
} from "../../react-18554/src/types.ts";

/*
 * Generated from human-session.json by ${generatorId}.
 * Do not edit: regenerate with bun generate.ts.
 */
export const generatedCandidate: EffectCandidate = {
  id: "generated-from-three-product-decisions",
  run(batch, observe) {
    const effects: EffectNode[] = [];
${collection}

${execution}

${detachment}
  },
};
`;
}

export function compileAlignment(session: HumanSession): GeneratedBundle {
  if (session.schemaVersion !== 1 || session.intent.trim() === "") {
    throw new Error("Expected a version 1 session with a product intent");
  }

  const phase = decision(session, "phase-order");
  const scope = decision(session, "effect-scope");
  const identity = decision(session, "retained-identity");
  assertChoice(phase, ["global-release-barrier", "per-effect-order"]);
  assertChoice(scope, ["every-reachable-effect", "first-effect-only"]);
  assertChoice(identity, [
    "original-effect-objects",
    "observable-equivalence",
  ]);

  const capsules: ContractCapsule[] = [];
  const checks: ValidatorCheck[] = [];
  const relations: Relation[] = [];

  if (phase.choice === "global-release-barrier") {
    relations.push("release-before-acquire");
    capsules.push({
      id: "capability-passive-phase-coordination",
      kind: "capability",
      claim: "Every stale release completes before any replacement acquisition.",
      derivedFrom: phase.id,
      dependsOn: [],
      relations: ["release-before-acquire"],
    });
    checks.push({
      relation: "release-before-acquire",
      capsuleId: "capability-passive-phase-coordination",
      derivedFrom: phase.id,
      method: "bounded event-trace phase barrier",
    });
  }

  if (scope.choice === "every-reachable-effect") {
    relations.push("exactly-once");
    capsules.push({
      id: "leaf-complete-effect-scope",
      kind: "leaf",
      claim: "Every reachable effect callback is executed exactly once.",
      derivedFrom: scope.id,
      dependsOn: [],
      relations: ["exactly-once"],
    });
    checks.push({
      relation: "exactly-once",
      capsuleId: "leaf-complete-effect-scope",
      derivedFrom: scope.id,
      method: "bounded expected/observed event multiset comparison",
    });
  }

  if (identity.choice === "original-effect-objects") {
    relations.push("original-chain-detached");
    capsules.push({
      id: "overlay-original-object-identity",
      kind: "overlay",
      claim: "The original processed objects no longer retain chain links.",
      derivedFrom: identity.id,
      dependsOn: [],
      relations: ["original-chain-detached"],
    });
    checks.push({
      relation: "original-chain-detached",
      capsuleId: "overlay-original-object-identity",
      derivedFrom: identity.id,
      method: "post-state inspection of original object identities",
    });
  }

  const childIds = capsules.map((capsule) => capsule.id);
  capsules.unshift({
    id: "product-no-post-flush-retention",
    kind: "product",
    claim: session.intent,
    derivedFrom: "intent",
    dependsOn: childIds,
    relations: [],
  });

  const contract = {
    schemaVersion: 1,
    id: "react-18554-human-aligned-clamp",
    status: "generated-from-human-product-decisions",
    source: {
      intent: session.intent,
      humanDecisions: session.decisions.map(({ id, question, answer }) => ({
        id,
        question,
        answer,
      })),
    },
    layers: {
      product: {
        goal: session.intent,
      },
      implementationAuthority: {
        requiredInterface: "EffectCandidate.run(batch, observe)",
        privateAlgorithm: "generated but not prescribed by the contract",
      },
      evidence: {
        relations,
        finiteAbstraction: {
          minimumEffects: 0,
          maximumEffects: 4,
          effectVariants: [
            "neither",
            "release",
            "acquire",
            "release-and-acquire",
          ],
          assumptions: ["the input effect chain is finite and acyclic"],
        },
      },
    },
  } as LayeredContract;

  return {
    contract,
    hierarchy: {
      schemaVersion: 1,
      root: "product-no-post-flush-retention",
      capsules,
    },
    validatorPlan: {
      schemaVersion: 1,
      verdicts: ["valid", "invalid", "unknown"],
      checks,
      finiteAbstraction: {
        minimumEffects: 0,
        maximumEffects: 4,
        cases: 341,
      },
    },
    candidateSource: candidateSource(
      phase.choice,
      scope.choice,
      identity.choice,
    ),
    manifest: {
      generatorId,
      humanProductDecisions: session.decisions.length,
      caseSpecificFormalArtifactsAuthoredByHuman: 0,
      generatedArtifacts: [
        "contract.json",
        "contract-hierarchy.json",
        "validator-plan.json",
        "candidate.ts",
        "generation-manifest.json",
      ],
      limitations: [
        "Questions and choices are controlled; autonomous question discovery is not tested.",
        "Choice interpretation is a handwritten reusable compiler, not open-ended language understanding.",
        "The verifier and React kernel adapter remain handwritten infrastructure.",
        "The same bounded 341-case abstraction and exclusions as the prior probe remain.",
      ],
    },
  };
}

export function serializeBundle(
  bundle: GeneratedBundle,
): Record<string, string> {
  const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
  return {
    "contract.json": json(bundle.contract),
    "contract-hierarchy.json": json(bundle.hierarchy),
    "validator-plan.json": json(bundle.validatorPlan),
    "candidate.ts": bundle.candidateSource,
    "generation-manifest.json": json(bundle.manifest),
  };
}
