import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { Control } from "../src/control.js";
import { driveHeadless } from "../src/drivers.js";
import { createPiProposalWorker } from "../src/pi-worker.js";
import { RunStore } from "../src/store.js";

const root = await mkdtemp(join(tmpdir(), "pi-crust-driver-live-"));
const store = new RunStore(join(root, "run.sqlite"));

try {
  const control = new Control(store);
  const run = control.create(
    randomUUID(),
    "Define the smallest live proof that Pi can propose into durable state while a separate headless driver retains decision authority.",
  );
  const result = await driveHeadless({
    control,
    runId: run.id,
    worker: createPiProposalWorker({ cwd: root }),
    policy: (proposal) => {
      const payload = proposal.payload as {
        decisions?: unknown;
        unresolved?: unknown;
      };
      return Array.isArray(payload.decisions) &&
        Array.isArray(payload.unresolved)
        ? { kind: "accept" }
        : { kind: "pause", reason: "Proposal shape not understood." };
    },
  });

  process.stdout.write(
    `${JSON.stringify({
      stage: result.stage,
      driver: result.decision?.driver,
      model: "openai-codex/gpt-5.4",
      proposalId: result.proposal?.id,
      payloadHash: result.proposal?.payloadHash,
      payload: result.proposal?.payload,
    })}\n`,
  );
  if (result.stage !== "accepted") process.exitCode = 1;
} finally {
  store.close();
  await rm(root, { recursive: true, force: true });
}
