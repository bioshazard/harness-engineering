import type {
  EffectCandidate,
  LayeredContract,
  Relation,
  ValidationReceipt,
} from "../../react-18554/src/types.ts";

export type DecisionId =
  | "phase-order"
  | "effect-scope"
  | "retained-identity";

export type DecisionChoice =
  | "global-release-barrier"
  | "per-effect-order"
  | "every-reachable-effect"
  | "first-effect-only"
  | "original-effect-objects"
  | "observable-equivalence";

export type HumanDecision = {
  id: DecisionId;
  question: string;
  answer: string;
  choice: DecisionChoice;
};

export type HumanSession = {
  schemaVersion: 1;
  intent: string;
  decisions: HumanDecision[];
};

export type CapsuleKind = "product" | "capability" | "leaf" | "overlay";

export type ContractCapsule = {
  id: string;
  kind: CapsuleKind;
  claim: string;
  derivedFrom: DecisionId | "intent";
  dependsOn: string[];
  relations: Relation[];
};

export type ContractHierarchy = {
  schemaVersion: 1;
  root: string;
  capsules: ContractCapsule[];
};

export type ValidatorCheck = {
  relation: Relation;
  capsuleId: string;
  derivedFrom: DecisionId;
  method: string;
};

export type ValidatorPlan = {
  schemaVersion: 1;
  verdicts: ["valid", "invalid", "unknown"];
  checks: ValidatorCheck[];
  finiteAbstraction: {
    minimumEffects: number;
    maximumEffects: number;
    cases: number;
  };
};

export type GeneratedBundle = {
  contract: LayeredContract;
  hierarchy: ContractHierarchy;
  validatorPlan: ValidatorPlan;
  candidateSource: string;
  manifest: {
    generatorId: string;
    humanProductDecisions: number;
    caseSpecificFormalArtifactsAuthoredByHuman: 0;
    generatedArtifacts: string[];
    limitations: string[];
  };
};

export type TracedViolation = ValidationReceipt["violations"][number] & {
  capsuleId: string;
  decisionId: DecisionId;
};

export type AlignmentReceipt = Omit<ValidationReceipt, "violations"> & {
  violations: TracedViolation[];
  supportedCapsules: string[];
  trace: Array<{
    decisionId: DecisionId;
    answer: string;
    capsuleId: string;
    relation: Relation;
  }>;
};

export type ReceiptSummary = {
  candidateId: string;
  verdict: ValidationReceipt["verdict"];
  checkedCases: number;
  violatedRelations: Relation[];
  violatedCapsules: string[];
  unknownRelations: Relation[];
  bindings: ValidationReceipt["bindings"];
};

export type ProbeResult = {
  experiment: string;
  question: string;
  measurements: {
    humanProductDecisions: number;
    humanAnswerWords: number;
    caseSpecificFormalArtifactsAuthoredByHuman: 0;
    generatedArtifacts: number;
    generatedFormalCodeLines: number;
    handwrittenProbeInfrastructureLines: number;
    checkedCasesPerCandidate: number;
    mutantsCaught: number;
    mutantsTested: number;
    acceptableAlternativesAccepted: number;
    acceptableAlternativesTested: number;
    falseConstraintsObserved: number;
    unsupportedClaims: number;
  };
  decisionTrace: AlignmentReceipt["trace"];
  candidate: ReceiptSummary;
  acceptableAlternatives: ReceiptSummary[];
  mutants: ReceiptSummary[];
  conclusion: string;
  limitations: string[];
};

export type { EffectCandidate, LayeredContract, Relation };
