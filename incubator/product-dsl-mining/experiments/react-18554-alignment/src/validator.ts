import { validate } from "../../react-18554/src/validator.ts";
import type {
  AlignmentReceipt,
  EffectCandidate,
  HumanSession,
  LayeredContract,
  ValidatorPlan,
} from "./types.ts";

export function validateAlignedCandidate(
  session: HumanSession,
  contract: LayeredContract,
  plan: ValidatorPlan,
  candidate: EffectCandidate,
): AlignmentReceipt {
  const base = validate(contract, candidate);
  const checks = new Map(plan.checks.map((check) => [check.relation, check]));
  const answers = new Map(
    session.decisions.map((decision) => [decision.id, decision.answer]),
  );

  return {
    ...base,
    violations: base.violations.map((violation) => {
      const check = checks.get(violation.relation);
      if (!check) {
        throw new Error(`No trace for violated relation ${violation.relation}`);
      }
      return {
        ...violation,
        capsuleId: check.capsuleId,
        decisionId: check.derivedFrom,
      };
    }),
    supportedCapsules: plan.checks
      .filter((check) => base.supportedRelations.includes(check.relation))
      .map((check) => check.capsuleId),
    trace: plan.checks.map((check) => ({
      decisionId: check.derivedFrom,
      answer: answers.get(check.derivedFrom) ?? "",
      capsuleId: check.capsuleId,
      relation: check.relation,
    })),
  };
}
