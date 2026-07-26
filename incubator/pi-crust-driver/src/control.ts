import { digest } from "./hash.js";
import type {
  DriverDecision,
  DriverName,
  Payload,
  Run,
} from "./types.js";
import type { RunStore } from "./store.js";

export class Control {
  constructor(private readonly store: RunStore) {}

  create(id: string, intent: string): Run {
    const timestamp = new Date().toISOString();
    return this.store.create({
      id,
      revision: 0,
      intent,
      stage: "awaiting_proposal",
      createdAt: timestamp,
      updatedAt: timestamp,
    });
  }

  run(id: string): Run {
    return this.store.get(id);
  }

  propose(id: string, expectedRevision: number, payload: Payload): Run {
    return this.store.update(id, expectedRevision, (run) => {
      if (run.stage !== "awaiting_proposal") {
        throw new Error(`Proposal is invalid from ${run.stage}`);
      }
      const payloadHash = digest(payload);
      const baseRevision = run.revision;
      run.proposal = {
        id: digest({ runId: run.id, revision: baseRevision, payloadHash }),
        baseRevision,
        payload: structuredClone(payload),
        payloadHash,
        createdAt: new Date().toISOString(),
      };
      run.stage = "awaiting_decision";
    });
  }

  pause(
    id: string,
    expectedRevision: number,
    proposalId: string,
    driver: DriverName,
    reason: string,
  ): Run {
    return this.store.update(id, expectedRevision, (run) => {
      this.assertPending(run, proposalId);
      if (!reason.trim()) throw new Error("Pause reason is required");
      run.pause = {
        driver,
        proposalId,
        reason: reason.trim(),
        createdAt: new Date().toISOString(),
      };
    });
  }

  decide(
    id: string,
    expectedRevision: number,
    proposalId: string,
    driver: DriverName,
    decision: Exclude<DriverDecision, { kind: "pause" }>,
  ): Run {
    return this.store.update(id, expectedRevision, (run) => {
      this.assertPending(run, proposalId);
      if (decision.kind === "reject" && !decision.reason.trim()) {
        throw new Error("Rejection reason is required");
      }
      run.decision = {
        kind: decision.kind,
        driver,
        proposalId,
        ...(decision.kind === "reject"
          ? { reason: decision.reason.trim() }
          : {}),
        createdAt: new Date().toISOString(),
      };
      run.stage = decision.kind === "accept" ? "accepted" : "rejected";
      delete run.pause;
    });
  }

  private assertPending(run: Run, proposalId: string): void {
    if (
      run.stage !== "awaiting_decision" ||
      !run.proposal ||
      run.proposal.id !== proposalId
    ) {
      throw new Error("Exact pending proposal is required");
    }
  }
}
