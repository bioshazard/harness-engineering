import { describe, expect, test } from "bun:test";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildReceipts } from "../contract.ts";
import {
  checkAdd,
  checkComplete,
  checkList,
  checkRename,
  collectEvidence,
} from "../conformance.ts";
import { hierarchy, policies } from "../hierarchy.ts";
import { completeEveryTodo, renameWithNewIdentity } from "../mutant.ts";

const root = dirname(dirname(fileURLToPath(import.meta.url)));

describe("bounded semantic contracts", () => {
  test("the concrete implementation conforms", () => {
    expect(checkAdd().status).toBe("supported");
    expect(checkList().status).toBe("supported");
    expect(checkComplete().status).toBe("supported");
    expect(checkRename().status).toBe("supported");
  });

  test("the complete-all mutant is rejected", () => {
    const result = checkComplete(completeEveryTodo);
    expect(result.status).toBe("violated");
    expect(result.details).toMatchObject({ id: 1 });
  });

  test("the rename-with-new-identity mutant is rejected", () => {
    const result = checkRename(renameWithNewIdentity);
    expect(result.status).toBe("violated");
    expect(result.details).toMatchObject({ id: 1 });
  });
});

test("evidence composes to a supported product receipt", async () => {
  const bundle = buildReceipts(hierarchy, await collectEvidence(root), policies);
  expect(bundle.receipts.every((receipt) => receipt.status === "supported")).toBe(
    true,
  );
  expect(bundle.receipts[0]?.capsuleId).toBe("product.todo-cli");
  expect(bundle.rootReceiptHash).toHaveLength(64);
  expect(
    bundle.receipts.every((receipt) => receipt.unmetObligations.length === 0),
  ).toBe(true);
});

test("an undischarged obligation remains unknown", async () => {
  const evidence = await collectEvidence(root);
  const capabilityEvidence = evidence.get("capability.manage-todos") ?? [];
  evidence.set(
    "capability.manage-todos",
    capabilityEvidence.map((item) => ({ ...item, discharges: [] })),
  );
  const bundle = buildReceipts(hierarchy, evidence, policies);
  const capability = bundle.receipts.find(
    (receipt) => receipt.capsuleId === "capability.manage-todos",
  );

  expect(capability?.status).toBe("unknown");
  expect(capability?.unmetObligations).toEqual([
    "capability.manage-todos.dispatch",
  ]);
  expect(bundle.receipts[0]?.status).toBe("unknown");
});

test("a parent correction invalidates its receipt and every ancestor", async () => {
  const evidence = await collectEvidence(root);
  const before = buildReceipts(hierarchy, evidence, policies);
  const corrected = hierarchy.map((capsule) =>
    capsule.id === "operation.complete"
      ? {
          ...capsule,
          guarantees: [
            ...capsule.guarantees,
            {
              id: "operation.complete.idempotent",
              statement: "Completion is idempotent.",
            },
          ],
        }
      : capsule,
  );
  const after = buildReceipts(corrected, evidence, policies);
  const beforeById = new Map(
    before.receipts.map((receipt) => [receipt.capsuleId, receipt.receiptHash]),
  );
  const afterById = new Map(
    after.receipts.map((receipt) => [receipt.capsuleId, receipt.receiptHash]),
  );

  expect(afterById.get("operation.complete")).not.toBe(
    beforeById.get("operation.complete"),
  );
  expect(afterById.get("capability.manage-todos")).not.toBe(
    beforeById.get("capability.manage-todos"),
  );
  expect(after.rootReceiptHash).not.toBe(before.rootReceiptHash);
  expect(afterById.get("operation.add")).toBe(beforeById.get("operation.add"));
  expect(
    after.receipts.find((receipt) => receipt.capsuleId === "operation.complete")
      ?.status,
  ).toBe("unknown");
  expect(after.receipts[0]?.status).toBe("unknown");
});

test("a rename-only source revision preserves sibling receipts", async () => {
  const before = buildReceipts(
    hierarchy,
    await collectEvidence(root),
    policies,
  );
  const after = buildReceipts(
    hierarchy,
    await collectEvidence(root, hierarchy, policies, {
      symbolOverrides: {
        "src/domain.ts#renameTodo": "simulated renameTodo revision",
      },
    }),
    policies,
  );
  const beforeById = new Map(
    before.receipts.map((receipt) => [receipt.capsuleId, receipt.receiptHash]),
  );
  const afterById = new Map(
    after.receipts.map((receipt) => [receipt.capsuleId, receipt.receiptHash]),
  );

  for (const operation of ["add", "list", "complete"]) {
    expect(afterById.get(`operation.${operation}`)).toBe(
      beforeById.get(`operation.${operation}`),
    );
  }
  expect(afterById.get("code.rename")).not.toBe(beforeById.get("code.rename"));
  expect(afterById.get("operation.rename")).not.toBe(
    beforeById.get("operation.rename"),
  );
  expect(after.rootReceiptHash).not.toBe(before.rootReceiptHash);
});
