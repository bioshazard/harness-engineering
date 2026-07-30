import { createHash } from "node:crypto";
import type {
  EffectCandidate,
  EffectEvent,
  EffectNode,
  LayeredContract,
  Relation,
  ValidationReceipt,
} from "./types.ts";

const supportedRelations: Relation[] = [
  "release-before-acquire",
  "exactly-once",
  "original-chain-detached",
];
const verifierId = "react-effect-bounded-validator-v2";

function hash(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function buildCase(size: number, variantMask: number) {
  const effects: EffectNode[] = Array.from({ length: size }, (_, index) => {
    const variant = Math.floor(variantMask / 4 ** index) % 4;
    return {
      id: `effect-${index}`,
      hasRelease: (variant & 1) !== 0,
      hasAcquire: (variant & 2) !== 0,
      nextEffect: null,
    };
  });
  for (let index = 0; index < effects.length - 1; index += 1) {
    effects[index].nextEffect = effects[index + 1];
  }
  const expectedEvents: EffectEvent[] = [
    ...effects
      .filter((effect) => effect.hasRelease)
      .map((effect) => ({ phase: "release" as const, effectId: effect.id })),
    ...effects
      .filter((effect) => effect.hasAcquire)
      .map((effect) => ({ phase: "acquire" as const, effectId: effect.id })),
  ];
  return {
    id: `size-${size}-variant-${variantMask}`,
    batch: { firstEffect: effects[0] ?? null },
    effects,
    expectedEvents,
  };
}

function same(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function eventMultiset(events: EffectEvent[]): string[] {
  return events
    .map((event) => `${event.phase}:${event.effectId}`)
    .sort();
}

export function validate(
  contract: LayeredContract,
  candidate: EffectCandidate,
): ValidationReceipt {
  const required = contract.layers.evidence.relations;
  const unknownRelations = required.filter(
    (relation) => !supportedRelations.includes(relation),
  );
  const violations: ValidationReceipt["violations"] = [];
  let checkedCases = 0;

  const { minimumEffects, maximumEffects } =
    contract.layers.evidence.finiteAbstraction;
  for (let size = minimumEffects; size <= maximumEffects; size += 1) {
    for (let variant = 0; variant < 4 ** size; variant += 1) {
      const testCase = buildCase(size, variant);
      const observedEvents: EffectEvent[] = [];
      checkedCases += 1;

      try {
        candidate.run(testCase.batch, (event) => observedEvents.push(event));
      } catch (error) {
        violations.push({
          relation: "exactly-once",
          caseId: testCase.id,
          expected: testCase.expectedEvents,
          observed: { error: error instanceof Error ? error.message : String(error) },
        });
        continue;
      }

      if (required.includes("release-before-acquire")) {
        const phases = observedEvents.map((event) => event.phase);
        const firstAcquire = phases.indexOf("acquire");
        const releaseAfterAcquire =
          firstAcquire >= 0 &&
          phases.slice(firstAcquire + 1).includes("release");
        if (releaseAfterAcquire) {
          violations.push({
            relation: "release-before-acquire",
            caseId: testCase.id,
            expected: "no release after the first acquire",
            observed: observedEvents,
          });
        }
      }

      if (
        required.includes("exactly-once") &&
        !same(
          eventMultiset(observedEvents),
          eventMultiset(testCase.expectedEvents),
        )
      ) {
        violations.push({
          relation: "exactly-once",
          caseId: testCase.id,
          expected: testCase.expectedEvents,
          observed: observedEvents,
        });
      }

      if (
        required.includes("original-chain-detached") &&
        testCase.effects.some((effect) => effect.nextEffect !== null)
      ) {
        violations.push({
          relation: "original-chain-detached",
          caseId: testCase.id,
          expected: testCase.effects.map((effect) => ({
            id: effect.id,
            nextEffect: null,
          })),
          observed: testCase.effects.map((effect) => ({
            id: effect.id,
            nextEffect: effect.nextEffect?.id ?? null,
          })),
        });
      }
    }
  }

  return {
    verdict:
      violations.length > 0
        ? "invalid"
        : unknownRelations.length > 0
          ? "unknown"
          : "valid",
    contractId: contract.id,
    candidateId: candidate.id,
    bindings: {
      contractHash: hash(JSON.stringify(contract)),
      candidateHash: hash(
        JSON.stringify({ id: candidate.id, source: candidate.run.toString() }),
      ),
      verifierId,
    },
    checkedCases,
    supportedRelations: required.filter((relation) =>
      supportedRelations.includes(relation),
    ),
    unknownRelations,
    violations,
  };
}
