import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildReceipts } from "./contract.ts";
import { checkComplete, collectEvidence } from "./conformance.ts";
import { hierarchy } from "./hierarchy.ts";
import { completeEveryTodo } from "./mutant.ts";

const root = dirname(fileURLToPath(import.meta.url));
const evidence = await collectEvidence(root);
const bundle = buildReceipts(hierarchy, evidence);
const receiptPath = join(root, "receipts", "latest.json");
await mkdir(dirname(receiptPath), { recursive: true });
await writeFile(receiptPath, `${JSON.stringify(bundle, null, 2)}\n`);

for (const receipt of bundle.receipts) {
  console.log(`${receipt.status.toUpperCase().padEnd(9)} ${receipt.capsuleId}`);
}

const mutant = checkComplete(completeEveryTodo);
console.log(`${mutant.status.toUpperCase().padEnd(9)} mutant.complete-all`);
console.log(`receipt ${bundle.rootReceiptHash}`);

if (
  bundle.receipts.some((receipt) => receipt.status !== "supported") ||
  mutant.status !== "violated"
) {
  process.exitCode = 1;
}
