import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildReceipts } from "./contract.ts";
import {
  checkComplete,
  checkRename,
  collectEvidence,
  verificationContext,
} from "./conformance.ts";
import { hierarchy, policies } from "./hierarchy.ts";
import { completeEveryTodo, renameWithNewIdentity } from "./mutant.ts";

const root = dirname(fileURLToPath(import.meta.url));
const evidence = await collectEvidence(root);
const bundle = buildReceipts(
  hierarchy,
  evidence,
  policies,
  await verificationContext(root),
);
const receiptPath = join(root, "receipts", "latest.json");
await mkdir(dirname(receiptPath), { recursive: true });
await writeFile(receiptPath, `${JSON.stringify(bundle, null, 2)}\n`);

for (const receipt of bundle.receipts) {
  const control =
    receipt.control.mode === "delegated"
      ? `delegated:${receipt.control.grantId}`
      : receipt.control.mode;
  console.log(
    `${receipt.status.toUpperCase().padEnd(9)} ${receipt.capsuleId} [${control}]`,
  );
}

const mutant = checkComplete(completeEveryTodo);
console.log(`${mutant.status.toUpperCase().padEnd(9)} mutant.complete-all`);
const renameMutant = checkRename(renameWithNewIdentity);
console.log(
  `${renameMutant.status.toUpperCase().padEnd(9)} mutant.rename-new-identity`,
);
console.log(`receipt ${bundle.rootReceiptHash}`);

if (
  bundle.receipts.some((receipt) => receipt.status !== "supported") ||
  mutant.status !== "violated" ||
  renameMutant.status !== "violated"
) {
  process.exitCode = 1;
}
