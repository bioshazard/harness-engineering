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
import { hierarchy } from "../hierarchy.ts";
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
  const bundle = buildReceipts(hierarchy, await collectEvidence(root));
  expect(bundle.receipts.every((receipt) => receipt.status === "supported")).toBe(
    true,
  );
  expect(bundle.receipts[0]?.capsuleId).toBe("product.todo-cli");
  expect(bundle.rootReceiptHash).toHaveLength(64);
});

test("a parent correction invalidates its receipt and every ancestor", async () => {
  const evidence = await collectEvidence(root);
  const before = buildReceipts(hierarchy, evidence);
  const corrected = hierarchy.map((capsule) =>
    capsule.id === "operation.complete"
      ? {
          ...capsule,
          guarantees: [...capsule.guarantees, "Completion is idempotent."],
        }
      : capsule,
  );
  const after = buildReceipts(corrected, evidence);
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
