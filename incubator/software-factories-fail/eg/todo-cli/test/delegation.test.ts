import { expect, test } from "bun:test";
import { appendFile, cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildReceipts,
  capsuleContractHash,
  type AuthorityLock,
  type CapsuleKind,
  type ProjectionShape,
} from "../contract.ts";
import {
  collectEvidence,
  loadAuthority,
  verificationContext,
} from "../conformance.ts";
import { hierarchy, policies } from "../hierarchy.ts";

const root = dirname(dirname(fileURLToPath(import.meta.url)));

async function verify(
  authority: AuthorityLock,
  capsules = hierarchy,
  context?: Awaited<ReturnType<typeof verificationContext>>,
) {
  const resolvedContext =
    context ?? (await verificationContext(root, authority));
  return buildReceipts(
    capsules,
    await collectEvidence(root, authority, capsules),
    policies,
    resolvedContext,
  );
}

const delegatedKinds: CapsuleKind[] = [
  "operation",
  "module",
  "implementation",
  "code",
];
const delegatedShapes: ProjectionShape[] = [
  "state-transition",
  "source-graph",
];

test("the initial operator frontier delegates module realization", async () => {
  const bundle = await verify(await loadAuthority(root));
  expect(
    bundle.receipts.find((item) => item.capsuleId === "operation.rename")
      ?.control,
  ).toEqual({ mode: "approved" });
  expect(
    bundle.receipts.find((item) => item.capsuleId === "module.rename-flow")
      ?.control,
  ).toEqual({
    mode: "delegated",
    grantId: "delegate.operation-realization",
  });
});

test("fresh evidence cannot change an operator-approved operation contract", async () => {
  const authority = await loadAuthority(root);
  const changed = hierarchy.map((capsule) =>
    capsule.id === "operation.rename"
      ? {
          ...capsule,
          guarantees: capsule.guarantees.map((obligation) => ({
            ...obligation,
            projection: {
              ...obligation.projection,
              artifact: { adversarialMeaning: "rename may delete siblings" },
            },
          })),
        }
      : capsule,
  );
  const bundle = await verify(authority, changed);
  expect(
    bundle.receipts.find((item) => item.capsuleId === "operation.rename")
      ?.status,
  ).toBe("unknown");
});

test("the operator can raise the frontier from operations to capability", async () => {
  const current = await loadAuthority(root);
  const authority: AuthorityLock = {
    ...current,
    approvedCapsules: Object.fromEntries(
      hierarchy
        .filter((item) =>
          ["product.todo-cli", "capability.manage-todos"].includes(item.id),
        )
        .map((item) => [item.id, capsuleContractHash(item, policies)]),
    ),
    delegations: [
      {
        id: "delegate.capability-realization",
        roots: [
          "operation.add",
          "operation.list",
          "operation.complete",
          "operation.rename",
          "code.persistence",
        ],
        allowedKinds: delegatedKinds,
        allowedProjectionShapes: delegatedShapes,
        allowedEffects: ["local-filesystem"],
        environmentId: "todo-local-v1",
      },
    ],
  };
  const bundle = await verify(authority);
  expect(bundle.receipts[0]?.status).toBe("supported");
  expect(
    bundle.receipts.find((item) => item.capsuleId === "operation.rename")
      ?.control,
  ).toEqual({
    mode: "delegated",
    grantId: "delegate.capability-realization",
  });
});

test("the frontier cannot rise above the highest executable oracle", async () => {
  const current = await loadAuthority(root);
  const product = hierarchy.find((item) => item.id === "product.todo-cli")!;
  const authority: AuthorityLock = {
    ...current,
    approvedCapsules: {
      [product.id]: capsuleContractHash(product, policies),
    },
    delegations: [
      {
        id: "delegate.product-realization",
        roots: ["capability.manage-todos", "code.persistence"],
        allowedKinds: [
          "capability",
          "operation",
          "module",
          "implementation",
          "code",
        ],
        allowedProjectionShapes: [
          "human-approval",
          "interface",
          ...delegatedShapes,
        ],
        allowedEffects: ["local-filesystem"],
        environmentId: "todo-local-v1",
      },
    ],
  };
  const bundle = await verify(authority);
  expect(bundle.receipts[0]?.status).toBe("unknown");
  expect(bundle.receipts[0]?.trustFailures).toContain(
    "delegate.product-realization has no executable approved ancestor.",
  );
});

test("environment drift retracts every delegation", async () => {
  const authority = await loadAuthority(root);
  const context = await verificationContext(root, authority);
  const bundle = await verify(authority, hierarchy, {
    ...context,
    observedEnvironmentHash: "drifted-environment",
  });
  expect(bundle.receipts[0]?.status).toBe("unknown");
});

test("changing delegated authority changes the receipt root", async () => {
  const authority = await loadAuthority(root);
  const before = await verify(authority);
  const expanded: AuthorityLock = {
    ...authority,
    delegations: authority.delegations.map((grant) => ({
      ...grant,
      allowedEffects: [...grant.allowedEffects, "network"],
    })),
  };
  const after = await verify(expanded);
  expect(after.receipts[0]?.status).toBe("supported");
  expect(after.authorityHash).not.toBe(before.authorityHash);
  expect(after.rootReceiptHash).not.toBe(before.rootReceiptHash);
});

test("a novel effect exceeds delegated authority even with fresh evidence", async () => {
  const authority = await loadAuthority(root);
  const temporary = await mkdtemp(join(tmpdir(), "todo-authority-"));
  const copyRoot = join(temporary, "todo-cli");
  try {
    await cp(root, copyRoot, { recursive: true });
    await appendFile(
      join(copyRoot, "src/operations/rename.ts"),
      '\nimport "node:http"; // simulated novel authority\n',
    );
    const context = await verificationContext(copyRoot, authority);
    const bundle = buildReceipts(
      hierarchy,
      await collectEvidence(copyRoot, authority),
      policies,
      context,
    );
    expect(context.observedEffects).toContain("network");
    expect(bundle.receipts[0]?.status).toBe("unknown");
    expect(
      bundle.receipts.some((item) =>
        item.trustFailures.includes(
          "delegate.operation-realization does not allow the observed network effect.",
        ),
      ),
    ).toBe(true);
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
});
