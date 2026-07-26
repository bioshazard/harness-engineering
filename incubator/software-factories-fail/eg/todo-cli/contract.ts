import { createHash } from "node:crypto";

export const capsuleKinds = [
  "product",
  "capability",
  "operation",
  "module",
  "implementation",
  "code",
] as const;

export type CapsuleKind = (typeof capsuleKinds)[number];
export type ClaimStatus =
  | "supported"
  | "violated"
  | "unknown"
  | "out_of_scope";
export type Assurance = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type EvidenceKind =
  | "approval"
  | "model-check"
  | "integration-test"
  | "static-check"
  | "source-binding";

export type Policy = {
  id: string;
  assumptions: string[];
  exclusions: string[];
};

export type EvidenceRequirement = {
  id: string;
  kind: EvidenceKind;
  adapter: string;
  producerId: string;
  minimumAssurance: Assurance;
};

export type ProjectionShape =
  | "requirements"
  | "state-transition"
  | "state-machine"
  | "relational-model"
  | "temporal-model"
  | "schema"
  | "interface"
  | "policy"
  | "property"
  | "source-graph"
  | "runtime-trace"
  | "proof"
  | "human-approval";

export type Projection = {
  shape: ProjectionShape;
  realization: string;
  artifact: unknown;
};

export type Obligation = {
  id: string;
  annotation: string;
  projection: Projection;
  requirements: EvidenceRequirement[];
};

export type SourceBinding = {
  path: string;
};

export type Capsule = {
  id: string;
  kind: CapsuleKind;
  dependsOn: string[];
  annotation: string;
  policyRefs: string[];
  assumptions: string[];
  authority: string[];
  guarantees: Obligation[];
  implementationFreedom: string[];
  exclusions: string[];
  sourceBindings?: SourceBinding[];
};

export type Evidence = {
  id: string;
  requirementId: string;
  obligationId: string;
  status: Exclude<ClaimStatus, "unknown">;
  projectionHash: string;
  kind: EvidenceKind;
  adapter: string;
  assurance: Assurance;
  producerId: string;
  producerHash: string;
  subjectHash: string;
  summary: string;
  details?: unknown;
};

export type AuthorityLock = {
  schema: 1;
  approvedContractRootHash: string;
  approvedBy: string;
  trustedVerifierHash: string;
  trustedProducers: Record<string, string>;
};

export type VerificationContext = {
  authority: AuthorityLock;
  observedVerifierHash: string;
  observedSubjects: Readonly<Record<string, string>>;
};

export type Receipt = {
  capsuleId: string;
  kind: CapsuleKind;
  status: ClaimStatus;
  contractHash: string;
  dependencyReceiptHashes: string[];
  evidence: Evidence[];
  satisfiedRequirements: string[];
  unmetRequirements: string[];
  trustFailures: string[];
  policyHashes: string[];
  assumptions: string[];
  unmodeled: string[];
  receiptHash: string;
};

export type ReceiptBundle = {
  meaning: "supported-relative-to-approved-contract";
  approvedContractRootHash: string;
  rootReceiptHash: string;
  receipts: Receipt[];
};

export function canonicalize(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalize).join(",")}]`;
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== undefined)
      .sort(([left], [right]) => left.localeCompare(right));
    return `{${entries
      .map(([key, item]) => `${JSON.stringify(key)}:${canonicalize(item)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

export function hash(value: unknown): string {
  return createHash("sha256").update(canonicalize(value)).digest("hex");
}

export function obligationProjectionHash(obligation: Obligation): string {
  return hash(obligation.projection);
}

function normativeCapsule(capsule: Capsule): unknown {
  return {
    id: capsule.id,
    kind: capsule.kind,
    dependsOn: [...capsule.dependsOn].sort(),
    policyRefs: [...capsule.policyRefs].sort(),
    assumptions: capsule.assumptions,
    authority: capsule.authority,
    guarantees: capsule.guarantees.map((obligation) => ({
      id: obligation.id,
      projection: obligation.projection,
      requirements: obligation.requirements,
    })),
    implementationFreedom: capsule.implementationFreedom,
    exclusions: capsule.exclusions,
    sourceBindings: capsule.sourceBindings,
  };
}

export function capsuleContractHash(
  capsule: Capsule,
  policies: Policy[],
): string {
  const byId = new Map(policies.map((policy) => [policy.id, policy]));
  return hash({
    capsule: normativeCapsule(capsule),
    policies: capsule.policyRefs.map((id) => {
      const policy = byId.get(id);
      if (!policy) throw new Error(`${capsule.id} references unknown ${id}`);
      return policy;
    }),
  });
}

export function contractRootHash(
  capsules: Capsule[],
  policies: Policy[],
): string {
  return hash({
    capsules: [...capsules]
      .sort((left, right) => left.id.localeCompare(right.id))
      .map(normativeCapsule),
    policies: [...policies].sort((left, right) =>
      left.id.localeCompare(right.id),
    ),
  });
}

export function validateHierarchy(
  capsules: Capsule[],
  policies: Policy[],
): string {
  const byId = new Map(capsules.map((capsule) => [capsule.id, capsule]));
  const policyIds = new Set(policies.map((policy) => policy.id));
  if (byId.size !== capsules.length) throw new Error("Capsule IDs must be unique");
  if (policyIds.size !== policies.length) throw new Error("Policy IDs must be unique");

  const roots = capsules.filter(
    (candidate) =>
      !capsules.some((capsule) => capsule.dependsOn.includes(candidate.id)),
  );
  if (roots.length !== 1 || roots[0]?.kind !== "product") {
    throw new Error("Graph must have exactly one product root");
  }

  const obligationIds = new Set<string>();
  const requirementIds = new Set<string>();
  for (const capsule of capsules) {
    for (const dependency of capsule.dependsOn) {
      if (!byId.has(dependency)) {
        throw new Error(`${capsule.id} depends on unknown ${dependency}`);
      }
      const dependencyKind = byId.get(dependency)?.kind;
      if (
        dependencyKind &&
        capsuleKinds.indexOf(dependencyKind) < capsuleKinds.indexOf(capsule.kind)
      ) {
        throw new Error(`${capsule.id} depends upward on ${dependency}`);
      }
    }
    for (const policyRef of capsule.policyRefs) {
      if (!policyIds.has(policyRef)) {
        throw new Error(`${capsule.id} references unknown ${policyRef}`);
      }
    }
    for (const obligation of capsule.guarantees) {
      if (obligationIds.has(obligation.id)) {
        throw new Error(`Duplicate obligation ${obligation.id}`);
      }
      obligationIds.add(obligation.id);
      if (obligation.requirements.length === 0) {
        throw new Error(`${obligation.id} has no evidence requirement`);
      }
      for (const requirement of obligation.requirements) {
        if (requirementIds.has(requirement.id)) {
          throw new Error(`Duplicate requirement ${requirement.id}`);
        }
        requirementIds.add(requirement.id);
      }
    }
  }

  const visiting = new Set<string>();
  const visited = new Set<string>();
  function visit(id: string): void {
    if (visiting.has(id)) throw new Error(`Dependency cycle at ${id}`);
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dependency of byId.get(id)?.dependsOn ?? []) visit(dependency);
    visiting.delete(id);
    visited.add(id);
  }
  visit(roots[0]!.id);
  if (visited.size !== capsules.length) throw new Error("Graph is disconnected");
  return roots[0]!.id;
}

function statusOf(
  evidence: Evidence[],
  dependencies: Receipt[],
  unmet: string[],
  trustFailures: string[],
): ClaimStatus {
  const statuses: ClaimStatus[] = [
    ...evidence.map((item) => item.status),
    ...dependencies.map((item) => item.status),
  ];
  if (statuses.includes("violated")) return "violated";
  if (trustFailures.length > 0 || unmet.length > 0 || statuses.includes("unknown")) {
    return "unknown";
  }
  if (statuses.includes("out_of_scope")) return "out_of_scope";
  return "supported";
}

export function buildReceipts(
  capsules: Capsule[],
  evidenceByCapsule: ReadonlyMap<string, Evidence[]>,
  policies: Policy[],
  context: VerificationContext,
): ReceiptBundle {
  const rootId = validateHierarchy(capsules, policies);
  const actualRootHash = contractRootHash(capsules, policies);
  const graphTrustFailures: string[] = [];
  if (context.authority.approvedContractRootHash !== actualRootHash) {
    graphTrustFailures.push("Contract graph is not authority-approved.");
  }
  if (context.authority.trustedVerifierHash !== context.observedVerifierHash) {
    graphTrustFailures.push("Receipt verifier does not match the trusted hash.");
  }

  const capsuleById = new Map(capsules.map((capsule) => [capsule.id, capsule]));
  const policyById = new Map(policies.map((policy) => [policy.id, policy]));
  const receipts = new Map<string, Receipt>();

  function build(capsuleId: string): Receipt {
    const existing = receipts.get(capsuleId);
    if (existing) return existing;
    const capsule = capsuleById.get(capsuleId);
    if (!capsule) throw new Error(`Unknown capsule ${capsuleId}`);
    const dependencies = capsule.dependsOn
      .map(build)
      .sort((left, right) => left.capsuleId.localeCompare(right.capsuleId));
    const evidence = [...(evidenceByCapsule.get(capsule.id) ?? [])].sort(
      (left, right) => left.id.localeCompare(right.id),
    );
    const requirements = capsule.guarantees.flatMap((obligation) =>
      obligation.requirements.map((requirement) => ({ obligation, requirement })),
    );
    const trustFailures = [...graphTrustFailures];
    const satisfied = new Set<string>();
    const acceptedEvidence: Evidence[] = [];

    for (const item of evidence) {
      const match = requirements.find(
        ({ obligation, requirement }) =>
          obligation.id === item.obligationId &&
          requirement.id === item.requirementId,
      );
      if (!match) {
        trustFailures.push(`${item.id} targets no exact requirement.`);
        continue;
      }
      const trustedProducer =
        context.authority.trustedProducers[item.producerId];
      if (!trustedProducer || trustedProducer !== item.producerHash) {
        trustFailures.push(`${item.id} came from an untrusted producer.`);
        continue;
      }
      if (
        item.kind !== match.requirement.kind ||
        item.adapter !== match.requirement.adapter ||
        item.assurance < match.requirement.minimumAssurance ||
        item.producerId !== match.requirement.producerId ||
        item.projectionHash !== obligationProjectionHash(match.obligation)
      ) {
        trustFailures.push(`${item.id} does not satisfy its exact contract.`);
        continue;
      }
      const observedSubject =
        context.observedSubjects[match.requirement.id];
      if (observedSubject && observedSubject !== item.subjectHash) {
        trustFailures.push(`${item.id} targets a stale realization.`);
        continue;
      }
      satisfied.add(item.requirementId);
      acceptedEvidence.push(item);
    }

    const satisfiedRequirements = [...satisfied].sort();
    const unmetRequirements = requirements
      .map(({ requirement }) => requirement.id)
      .filter((id) => !satisfied.has(id))
      .sort();
    const resolvedPolicies = capsule.policyRefs.map((id) => {
      const policy = policyById.get(id);
      if (!policy) throw new Error(`Missing policy ${id}`);
      return policy;
    });
    const unsigned = {
      capsuleId: capsule.id,
      kind: capsule.kind,
      status: statusOf(
        acceptedEvidence,
        dependencies,
        unmetRequirements,
        trustFailures,
      ),
      contractHash: capsuleContractHash(capsule, policies),
      dependencyReceiptHashes: dependencies.map((item) => item.receiptHash),
      evidence,
      satisfiedRequirements,
      unmetRequirements,
      trustFailures: [...new Set(trustFailures)].sort(),
      policyHashes: resolvedPolicies.map(hash),
      assumptions: [
        ...resolvedPolicies.flatMap((policy) => policy.assumptions),
        ...capsule.assumptions,
      ],
      unmodeled: [
        ...resolvedPolicies.flatMap((policy) => policy.exclusions),
        ...capsule.exclusions,
      ],
    };
    const receipt = { ...unsigned, receiptHash: hash(unsigned) };
    receipts.set(capsule.id, receipt);
    return receipt;
  }

  const root = build(rootId);
  return {
    meaning: "supported-relative-to-approved-contract",
    approvedContractRootHash: context.authority.approvedContractRootHash,
    rootReceiptHash: root.receiptHash,
    receipts: capsules.map((capsule) => build(capsule.id)),
  };
}
