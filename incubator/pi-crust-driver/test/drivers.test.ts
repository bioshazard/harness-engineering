import { afterEach, describe, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Control } from "../src/control.js";
import { driveHeadless, driveInteractive } from "../src/drivers.js";
import { RunStore } from "../src/store.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  );
});

async function harness() {
  const root = await mkdtemp(join(tmpdir(), "pi-crust-driver-"));
  roots.push(root);
  const database = join(root, "driver.sqlite");
  const store = new RunStore(database);
  return { database, store, control: new Control(store) };
}

describe("one durable proposal state, two drivers", () => {
  test("interactive driver accepts an exact proposal", async () => {
    const { control } = await harness();
    const run = control.create("run-interactive", "Agree on one public seam.");
    const result = await driveInteractive({
      control,
      runId: run.id,
      worker: async () => ({ decisions: ["Use one public seam."] }),
      decide: async (proposal) => {
        expect(proposal.payload).toEqual({
          decisions: ["Use one public seam."],
        });
        return { kind: "accept" };
      },
    });

    expect(result.stage).toBe("accepted");
    expect(result.decision).toMatchObject({
      kind: "accept",
      driver: "interactive",
      proposalId: result.proposal?.id,
    });
  });

  test("headless policy can accept without an operator", async () => {
    const { control } = await harness();
    const run = control.create("run-headless", "Agree on one public seam.");
    const result = await driveHeadless({
      control,
      runId: run.id,
      worker: async () => ({ decisions: ["Use one public seam."] }),
      policy: (proposal) =>
        Array.isArray(
          (proposal.payload as { decisions?: unknown }).decisions,
        )
          ? { kind: "accept" }
          : { kind: "pause", reason: "Policy cannot decide." },
    });

    expect(result.stage).toBe("accepted");
    expect(result.decision?.driver).toBe("headless");
  });

  test("headless pause survives restart and interactive resume reuses the proposal", async () => {
    const { database, store, control } = await harness();
    const run = control.create("run-paused", "Agree on one public seam.");
    let workerCalls = 0;
    const paused = await driveHeadless({
      control,
      runId: run.id,
      worker: async () => {
        workerCalls += 1;
        return { decisions: ["Ambiguous seam."] };
      },
      policy: () => ({ kind: "pause", reason: "Operator judgment required." }),
    });

    expect(paused.stage).toBe("awaiting_decision");
    expect(paused.pause).toMatchObject({
      driver: "headless",
      reason: "Operator judgment required.",
      proposalId: paused.proposal?.id,
    });
    store.close();

    const resumedStore = new RunStore(database);
    const resumedControl = new Control(resumedStore);
    const accepted = await driveInteractive({
      control: resumedControl,
      runId: run.id,
      worker: async () => {
        workerCalls += 1;
        throw new Error("accepted proposal must not be regenerated");
      },
      decide: async () => ({ kind: "accept" }),
    });

    expect(workerCalls).toBe(1);
    expect(accepted.stage).toBe("accepted");
    if (!paused.proposal || !accepted.decision) {
      throw new Error("Expected paused proposal and terminal decision");
    }
    expect(accepted.decision.proposalId).toBe(paused.proposal.id);
    resumedStore.close();
  });

  test("stale driver revision cannot decide after another driver", async () => {
    const { control } = await harness();
    const created = control.create("run-race", "Agree on one public seam.");
    const proposed = control.propose(created.id, created.revision, {
      decisions: ["Use one seam."],
    });
    const accepted = control.decide(
      proposed.id,
      proposed.revision,
      proposed.proposal!.id,
      "interactive",
      { kind: "accept" },
    );

    expect(accepted.stage).toBe("accepted");
    expect(() =>
      control.decide(
        proposed.id,
        proposed.revision,
        proposed.proposal!.id,
        "headless",
        { kind: "reject", reason: "stale" },
      ),
    ).toThrow(/revision/i);
  });

  test("reopening rejects a proposal payload changed outside control", async () => {
    const { database, store, control } = await harness();
    const created = control.create("run-tampered", "Agree on one public seam.");
    const proposed = control.propose(created.id, created.revision, {
      decisions: ["Use one seam."],
    });
    store.close();

    const raw = new Database(database);
    const changed = {
      ...proposed,
      proposal: {
        ...proposed.proposal!,
        payload: { decisions: ["Tampered decision."] },
      },
    };
    raw
      .prepare("UPDATE runs SET body = ? WHERE id = ?")
      .run(JSON.stringify(changed), proposed.id);
    raw.close();

    const reopened = new RunStore(database);
    expect(() => reopened.get(proposed.id)).toThrow(/proposal/i);
    reopened.close();
  });
});
