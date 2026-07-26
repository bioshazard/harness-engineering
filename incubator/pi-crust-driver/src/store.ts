import { Database } from "bun:sqlite";
import { digest } from "./hash.js";
import type { Run } from "./types.js";

export class RunStore {
  private readonly database: Database;

  constructor(path: string) {
    this.database = new Database(path, { create: true });
    this.database.run(`
      CREATE TABLE IF NOT EXISTS runs (
        id TEXT PRIMARY KEY,
        revision INTEGER NOT NULL,
        body TEXT NOT NULL
      )
    `);
  }

  create(run: Run): Run {
    this.validate(run);
    this.database
      .prepare("INSERT INTO runs(id, revision, body) VALUES (?, ?, ?)")
      .run(run.id, run.revision, JSON.stringify(run));
    return structuredClone(run);
  }

  get(id: string): Run {
    const row = this.database
      .prepare("SELECT revision, body FROM runs WHERE id = ?")
      .get(id) as { revision: number; body: string } | null;
    if (!row) throw new Error(`Unknown run ${id}`);
    const run = JSON.parse(row.body) as Run;
    this.validate(run);
    if (row.revision !== run.revision) {
      throw new Error("Persisted run revision failed validation");
    }
    return structuredClone(run);
  }

  update(
    id: string,
    expectedRevision: number,
    change: (run: Run) => void,
  ): Run {
    const run = this.get(id);
    if (run.revision !== expectedRevision) {
      throw new Error(
        `Run revision changed: expected ${expectedRevision}, observed ${run.revision}`,
      );
    }
    change(run);
    run.revision += 1;
    run.updatedAt = new Date().toISOString();
    this.validate(run);
    const result = this.database
      .prepare(
        "UPDATE runs SET revision = ?, body = ? WHERE id = ? AND revision = ?",
      )
      .run(run.revision, JSON.stringify(run), id, expectedRevision);
    if (result.changes !== 1) throw new Error("Run revision changed");
    return structuredClone(run);
  }

  close(): void {
    this.database.close();
  }

  private validate(run: Run): void {
    const stages = new Set([
      "awaiting_proposal",
      "awaiting_decision",
      "accepted",
      "rejected",
    ]);
    if (
      typeof run.id !== "string" ||
      !run.id ||
      !Number.isInteger(run.revision) ||
      run.revision < 0 ||
      typeof run.intent !== "string" ||
      !run.intent ||
      !stages.has(run.stage)
    ) {
      throw new Error("Persisted run failed validation");
    }
    if (
      run.stage !== "awaiting_proposal" &&
      (!run.proposal ||
        typeof run.proposal.id !== "string" ||
        !Number.isInteger(run.proposal.baseRevision) ||
        !/^[a-f0-9]{64}$/.test(run.proposal.payloadHash) ||
        digest(run.proposal.payload) !== run.proposal.payloadHash ||
        digest({
          runId: run.id,
          revision: run.proposal.baseRevision,
          payloadHash: run.proposal.payloadHash,
        }) !== run.proposal.id)
    ) {
      throw new Error("Persisted proposal failed validation");
    }
    if (
      (run.stage === "accepted" || run.stage === "rejected") &&
      !run.decision
    ) {
      throw new Error("Terminal run has no decision");
    }
  }
}
