export type Relation =
  | "release-before-acquire"
  | "exactly-once"
  | "original-chain-detached"
  | "context-identity";

export type EffectNode = {
  id: string;
  hasRelease: boolean;
  hasAcquire: boolean;
  nextEffect: EffectNode | null;
};

export type EffectBatch = {
  firstEffect: EffectNode | null;
};

export type EffectEvent = {
  phase: "release" | "acquire";
  effectId: string;
};

export type EffectCandidate = {
  id: string;
  run(batch: EffectBatch, observe: (event: EffectEvent) => void): void;
};

export type LayeredContract = {
  id: string;
  layers: {
    evidence: {
      relations: Relation[];
      finiteAbstraction: {
        minimumEffects: number;
        maximumEffects: number;
      };
    };
  };
};

export type ValidationReceipt = {
  verdict: "valid" | "invalid" | "unknown";
  contractId: string;
  candidateId: string;
  bindings: {
    contractHash: string;
    candidateHash: string;
    verifierId: string;
  };
  checkedCases: number;
  supportedRelations: Relation[];
  unknownRelations: Relation[];
  violations: Array<{
    relation: Relation;
    caseId: string;
    expected: unknown;
    observed: unknown;
  }>;
};
