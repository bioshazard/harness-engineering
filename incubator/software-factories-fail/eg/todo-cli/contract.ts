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
export type ClaimStatus = "supported" | "violated" | "unknown";

export type Policy = {
  id: string;
  assumptions: string[];
  exclusions: string[];
};

export type Obligation = {
  id: string;
  statement: string;
};

export type SourceBinding = {
  path: string;
  symbol?: string;
};

export type Capsule = {
  id: string;
  kind: CapsuleKind;
  parentId?: string;
  statement: string;
  policyRefs: string[];
  assumptions: string[];
  authority: string[];
  guarantees: Obligation[];
  dischargesParent: string[];
  implementationFreedom: string[];
  evidenceRequired: string[];
  exclusions: string[];
  sourceBindings?: SourceBinding[];
};

export type Evidence = {
  id: string;
  status: ClaimStatus;
  summary: string;
  discharges: string[];
  contractHash: string;
  producerIdentity: string;
  producerHash: string;
  details?: unknown;
};

export type Receipt = {
  capsuleId: string;
  kind: CapsuleKind;
  status: ClaimStatus;
  contractHash: string;
  childReceiptHashes: string[];
  evidence: Evidence[];
  dischargedObligations: string[];
  unmetObligations: string[];
  policyHashes: string[];
  assumptions: string[];
  unmodeled: string[];
  receiptHash: string;
};

export type ReceiptBundle = {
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

export function capsuleContractHash(
  capsule: Capsule,
  policies: Policy[],
): string {
  const byId = new Map(policies.map((policy) => [policy.id, policy]));
  return hash({
    capsule,
    policies: capsule.policyRefs.map((id) => {
      const policy = byId.get(id);
      if (!policy) throw new Error(`${capsule.id} references unknown ${id}`);
      return policy;
    }),
  });
}

export function validateHierarchy(
  capsules: Capsule[],
  policies: Policy[],
): void {
  const byId = new Map(capsules.map((capsule) => [capsule.id, capsule]));
  const policyIds = new Set(policies.map((policy) => policy.id));
  if (byId.size !== capsules.length) {
    throw new Error("Capsule IDs must be unique");
  }
  if (policyIds.size !== policies.length) {
    throw new Error("Policy IDs must be unique");
  }

  const roots = capsules.filter((capsule) => capsule.parentId === undefined);
  if (roots.length !== 1 || roots[0]?.kind !== "product") {
    throw new Error("Hierarchy must have exactly one product root");
  }

  const obligationIds = new Set<string>();
  for (const capsule of capsules) {
    for (const policyRef of capsule.policyRefs) {
      if (!policyIds.has(policyRef)) {
        throw new Error(`${capsule.id} references unknown ${policyRef}`);
      }
    }
    for (const guarantee of capsule.guarantees) {
      if (obligationIds.has(guarantee.id)) {
        throw new Error(`Duplicate obligation ${guarantee.id}`);
      }
      obligationIds.add(guarantee.id);
    }
    if (capsule.kind === "product") continue;
    const parent = capsule.parentId ? byId.get(capsule.parentId) : undefined;
    if (!parent) throw new Error(`${capsule.id} has no parent`);
    const expected = capsuleKinds.indexOf(parent.kind) + 1;
    if (capsuleKinds[expected] !== capsule.kind) {
      throw new Error(`${capsule.id} does not follow ${parent.id}`);
    }
    const parentObligations = new Set(
      parent.guarantees.map((guarantee) => guarantee.id),
    );
    for (const discharge of capsule.dischargesParent) {
      if (!parentObligations.has(discharge)) {
        throw new Error(`${capsule.id} cannot discharge ${discharge}`);
      }
    }
  }
}

function combineStatus(
  evidence: Evidence[],
  children: Receipt[],
  unmet: string[],
): ClaimStatus {
  const statuses = [
    ...evidence.map((item) => item.status),
    ...children.map((item) => item.status),
  ];
  if (statuses.includes("violated")) return "violated";
  if (statuses.includes("unknown") || unmet.length > 0) return "unknown";
  return "supported";
}

export function buildReceipts(
  capsules: Capsule[],
  evidenceByCapsule: ReadonlyMap<string, Evidence[]>,
  policies: Policy[],
): ReceiptBundle {
  validateHierarchy(capsules, policies);
  const receipts = new Map<string, Receipt>();
  const capsuleById = new Map(capsules.map((capsule) => [capsule.id, capsule]));
  const policyById = new Map(policies.map((policy) => [policy.id, policy]));

  for (const capsule of [...capsules].reverse()) {
    const children = capsules
      .filter((candidate) => candidate.parentId === capsule.id)
      .map((child) => {
        const receipt = receipts.get(child.id);
        if (!receipt) throw new Error(`Missing child receipt for ${child.id}`);
        return receipt;
      })
      .sort((left, right) => left.capsuleId.localeCompare(right.capsuleId));
    const evidence = [...(evidenceByCapsule.get(capsule.id) ?? [])].sort(
      (left, right) => left.id.localeCompare(right.id),
    );
    const contractHash = capsuleContractHash(capsule, policies);
    const currentEvidence = evidence.map((item) =>
      item.contractHash === contractHash
        ? item
        : {
            ...item,
            status: "unknown" as const,
            summary: `${item.id} targets a stale contract.`,
          },
    );
    const ownObligations = new Set(
      capsule.guarantees.map((guarantee) => guarantee.id),
    );
    for (const item of currentEvidence) {
      for (const discharge of item.discharges) {
        if (!ownObligations.has(discharge)) {
          throw new Error(`${item.id} cannot discharge ${discharge}`);
        }
      }
    }
    const discharged = new Set(
      currentEvidence
        .filter((item) => item.status === "supported")
        .flatMap((item) => item.discharges),
    );
    for (const child of children.filter((item) => item.status === "supported")) {
      const childCapsule = capsuleById.get(child.capsuleId);
      for (const obligation of childCapsule?.dischargesParent ?? []) {
        discharged.add(obligation);
      }
    }
    const dischargedObligations = [...discharged].sort();
    const unmetObligations = [...ownObligations]
      .filter((id) => !discharged.has(id))
      .sort();
    const resolvedPolicies = capsule.policyRefs.map((id) => {
      const policy = policyById.get(id);
      if (!policy) throw new Error(`Missing policy ${id}`);
      return policy;
    });
    const unsigned = {
      capsuleId: capsule.id,
      kind: capsule.kind,
      status: combineStatus(currentEvidence, children, unmetObligations),
      contractHash,
      childReceiptHashes: children.map((child) => child.receiptHash),
      evidence: currentEvidence,
      dischargedObligations,
      unmetObligations,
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
    receipts.set(capsule.id, { ...unsigned, receiptHash: hash(unsigned) });
  }

  const ordered = capsules.map((capsule) => {
    const receipt = receipts.get(capsule.id);
    if (!receipt) throw new Error(`Missing receipt for ${capsule.id}`);
    return receipt;
  });
  const root = ordered.find((receipt) => receipt.kind === "product");
  if (!root) throw new Error("Missing product receipt");
  return { rootReceiptHash: root.receiptHash, receipts: ordered };
}
