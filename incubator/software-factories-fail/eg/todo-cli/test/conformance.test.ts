import { describe, expect, test } from "bun:test";
import { appendFile, cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildReceipts, type Evidence } from "../contract.ts";
import {
  checkAdd,
  checkComplete,
  checkList,
  checkRename,
  collectEvidence,
  loadAuthority,
  verificationContext,
} from "../conformance.ts";
import { hierarchy, policies } from "../hierarchy.ts";
import { completeEveryTodo, renameWithNewIdentity } from "../mutant.ts";

const root = dirname(dirname(fileURLToPath(import.meta.url)));

async function baseline() {
  const authority = await loadAuthority(root);
  const evidence = await collectEvidence(root, authority);
  const context = await verificationContext(root, authority);
  return {
    authority,
    evidence,
    context,
    bundle: buildReceipts(hierarchy, evidence, policies, context),
  };
}

function withoutEvidence(
  evidence: Map<string, Evidence[]>,
  capsuleId: string,
): Map<string, Evidence[]> {
  const copy = new Map(evidence);
  copy.delete(capsuleId);
  return copy;
}

function receipt(
  bundle: ReturnType<typeof buildReceipts>,
  capsuleId: string,
) {
  return bundle.receipts.find((item) => item.capsuleId === capsuleId);
}

describe("bounded semantic adapters", () => {
  test("the concrete implementation conforms", () => {
    expect(checkAdd().status).toBe("supported");
    expect(checkList().status).toBe("supported");
    expect(checkComplete().status).toBe("supported");
    expect(checkRename().status).toBe("supported");
  });

  test("adversarial mutants are rejected", () => {
    expect(checkComplete(completeEveryTodo).status).toBe("violated");
    expect(checkRename(renameWithNewIdentity).status).toBe("violated");
  });
});

test("evidence composes only relative to the governed contract", async () => {
  const { bundle } = await baseline();
  expect(bundle.meaning).toBe("supported-relative-to-governed-contract");
  expect(bundle.receipts.every((item) => item.status === "supported")).toBe(true);
  expect(receipt(bundle, "product.todo-cli")?.unmetRequirements).toEqual([]);
});

test("annotation edits are non-normative; projection edits stale approval and evidence", async () => {
  const { evidence, context, bundle } = await baseline();
  const relabeled = hierarchy.map((capsule) =>
    capsule.id === "implementation.rename"
      ? { ...capsule, annotation: "Misleading prose cannot change semantics." }
      : capsule,
  );
  const changedProjection = hierarchy.map((capsule) =>
    capsule.id === "implementation.rename"
      ? {
          ...capsule,
          guarantees: capsule.guarantees.map((obligation) => ({
            ...obligation,
            projection: {
              ...obligation.projection,
              artifact: { adversarialMeaning: "rename deletes every todo" },
            },
          })),
        }
      : capsule,
  );

  expect(
    buildReceipts(relabeled, evidence, policies, context).rootReceiptHash,
  ).toBe(bundle.rootReceiptHash);
  const changed = buildReceipts(changedProjection, evidence, policies, context);
  expect(receipt(changed, "implementation.rename")?.status).toBe("unknown");
  expect(receipt(changed, "product.todo-cli")?.status).toBe("unknown");
});

test("missing exact evidence cannot be replaced by supported descendants", async () => {
  const { evidence, context } = await baseline();
  const changed = buildReceipts(
    hierarchy,
    withoutEvidence(evidence, "capability.manage-todos"),
    policies,
    context,
  );
  expect(receipt(changed, "operation.add")?.status).toBe("supported");
  expect(receipt(changed, "capability.manage-todos")?.status).toBe("unknown");
  expect(receipt(changed, "capability.manage-todos")?.unmetRequirements).toEqual([
    "requirement.capability.manage-todos.coverage",
    "requirement.capability.manage-todos.dispatch",
    "requirement.capability.manage-todos.lifecycle",
  ]);
});

test("untrusted, under-assured, and missing approval evidence remain unknown", async () => {
  const { evidence, context } = await baseline();
  const cases = [
    (item: Evidence) => ({ ...item, producerHash: "untrusted" }),
    (item: Evidence) => ({ ...item, assurance: 0 as const }),
  ];
  for (const mutate of cases) {
    const changedEvidence = new Map(evidence);
    changedEvidence.set(
      "operation.rename",
      (evidence.get("operation.rename") ?? []).map(mutate),
    );
    const changed = buildReceipts(hierarchy, changedEvidence, policies, context);
    expect(receipt(changed, "operation.rename")?.status).toBe("unknown");
  }

  const noApproval = buildReceipts(
    hierarchy,
    withoutEvidence(evidence, "product.todo-cli"),
    policies,
    context,
  );
  expect(receipt(noApproval, "product.todo-cli")?.status).toBe("unknown");
});

test("out-of-scope is distinct and propagates", async () => {
  const { evidence, context } = await baseline();
  const changedEvidence = new Map(evidence);
  changedEvidence.set(
    "implementation.rename",
    (evidence.get("implementation.rename") ?? []).map((item) => ({
      ...item,
      status: "out_of_scope" as const,
    })),
  );
  const changed = buildReceipts(hierarchy, changedEvidence, policies, context);
  expect(receipt(changed, "implementation.rename")?.status).toBe("out_of_scope");
  expect(receipt(changed, "product.todo-cli")?.status).toBe("out_of_scope");
});

test("verifier and current source graph are independently pinned", async () => {
  const { authority, evidence, context } = await baseline();
  const untrustedVerifier = buildReceipts(hierarchy, evidence, policies, {
    ...context,
    observedVerifierHash: "edited-verifier",
  });
  expect(receipt(untrustedVerifier, "product.todo-cli")?.status).toBe("unknown");

  const temporary = await mkdtemp(join(tmpdir(), "todo-dag-"));
  const copyRoot = join(temporary, "todo-cli");
  try {
    await cp(root, copyRoot, { recursive: true });
    await appendFile(
      join(copyRoot, "src/commands/index.ts"),
      "\n// simulated dispatch revision\n",
    );
    const changed = buildReceipts(
      hierarchy,
      evidence,
      policies,
      await verificationContext(copyRoot, authority),
    );
    expect(receipt(changed, "capability.manage-todos")?.status).toBe("unknown");
    expect(receipt(changed, "operation.rename")?.status).toBe("supported");
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
});
