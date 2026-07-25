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

export type Capsule = {
  id: string;
  kind: CapsuleKind;
  parentId?: string;
  statement: string;
  assumptions: string[];
  authority: string[];
  guarantees: string[];
  implementationFreedom: string[];
  evidenceRequired: string[];
  exclusions: string[];
  sourceBindings?: string[];
};

export type Evidence = {
  id: string;
  status: ClaimStatus;
  summary: string;
  contractHash: string;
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

export function validateHierarchy(capsules: Capsule[]): void {
  const byId = new Map(capsules.map((capsule) => [capsule.id, capsule]));
  if (byId.size !== capsules.length) {
    throw new Error("Capsule IDs must be unique");
  }

  const roots = capsules.filter((capsule) => capsule.parentId === undefined);
  if (roots.length !== 1 || roots[0]?.kind !== "product") {
    throw new Error("Hierarchy must have exactly one product root");
  }

  for (const capsule of capsules) {
    if (capsule.kind === "product") continue;
    const parent = capsule.parentId ? byId.get(capsule.parentId) : undefined;
    if (!parent) throw new Error(`${capsule.id} has no parent`);
    const expected = capsuleKinds.indexOf(parent.kind) + 1;
    if (capsuleKinds[expected] !== capsule.kind) {
      throw new Error(`${capsule.id} does not follow ${parent.id}`);
    }
  }
}

function combineStatus(evidence: Evidence[], children: Receipt[]): ClaimStatus {
  const statuses = [
    ...evidence.map((item) => item.status),
    ...children.map((item) => item.status),
  ];
  if (statuses.includes("violated")) return "violated";
  if (statuses.includes("unknown")) return "unknown";
  return "supported";
}

export function buildReceipts(
  capsules: Capsule[],
  evidenceByCapsule: ReadonlyMap<string, Evidence[]>,
): ReceiptBundle {
  validateHierarchy(capsules);
  const receipts = new Map<string, Receipt>();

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
    const contractHash = hash(capsule);
    const currentEvidence = evidence.map((item) =>
      item.contractHash === contractHash
        ? item
        : {
            ...item,
            status: "unknown" as const,
            summary: `${item.id} targets a stale contract.`,
          },
    );
    const unsigned = {
      capsuleId: capsule.id,
      kind: capsule.kind,
      status: combineStatus(currentEvidence, children),
      contractHash,
      childReceiptHashes: children.map((child) => child.receiptHash),
      evidence: currentEvidence,
      assumptions: capsule.assumptions,
      unmodeled: capsule.exclusions,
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
