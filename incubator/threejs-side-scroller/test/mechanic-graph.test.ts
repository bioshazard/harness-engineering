import { describe, expect, test } from "bun:test";
import { validateArtifactSpec, type ArtifactSpec } from "../lib/artifact";
import { runPlaytest } from "../lib/game-engine";

export const bridgeProposal: ArtifactSpec = {
  name: "Signal Bridge",
  description: "A start signal deploys a full-span crossing.",
  graph: {
    nodes: [
      { id: "begin", kind: "start" },
      {
        id: "crossing",
        kind: "surface",
        input: "begin",
        x: 11,
        y: -2.55,
        width: 6,
        height: 0.4,
      },
    ],
  },
  parts: [
    {
      primitive: "box",
      position: [0, 0, 0],
      scale: [6, 0.3, 2],
      rotation: [0, 0, 0],
      color: "#78f0c3",
    },
  ],
};

const launcherProposal: ArtifactSpec = {
  ...bridgeProposal,
  name: "Contact Launcher",
  description: "Contact signals a bounded diagonal impulse.",
  graph: {
    nodes: [
      { id: "approach", kind: "contact", x: 6.5, width: 2 },
      {
        id: "launch",
        kind: "impulse",
        input: "approach",
        x: 7.2,
        width: 2,
        velocityX: 9,
        velocityY: 12,
      },
    ],
  },
};

const ferryProposal: ArtifactSpec = {
  ...bridgeProposal,
  name: "Signal Ferry",
  description: "Contact starts a platform translating across the gap.",
  graph: {
    nodes: [
      { id: "approach", kind: "contact", x: 6.5, width: 2.5 },
      {
        id: "ferry",
        kind: "translate",
        input: "approach",
        x: 8.2,
        y: -2.55,
        width: 3,
        height: 0.4,
        deltaX: 5,
        deltaY: 0,
        duration: 1.2,
      },
    ],
  },
};

describe("object playtest", () => {
  test("accepts a start signal linked to a surface", () => {
    expect(validateArtifactSpec(bridgeProposal)).toEqual(bridgeProposal);
  });

  test("runs six ordinary attempts", () => {
    const result = runPlaytest(validateArtifactSpec(bridgeProposal));

    expect(result.clearsGap).toBe(true);
    expect(result.runs).toHaveLength(6);
    expect(result.passedRuns).toBeGreaterThanOrEqual(result.requiredRuns);
  });

  test("supports a surface, a push, and a moving surface", () => {
    const proposals = [bridgeProposal, launcherProposal, ferryProposal];
    const kinds = proposals.map((proposal) =>
      validateArtifactSpec(proposal).graph.nodes.at(-1)?.kind,
    );

    expect(kinds).toEqual(["surface", "impulse", "translate"]);
    expect(
      proposals.map((proposal) =>
        runPlaytest(validateArtifactSpec(proposal)).clearsGap,
      ),
    ).toEqual([true, true, true]);
  });

  test("reports a safe object that usually misses the gap", () => {
    const shortCrossing = {
      ...bridgeProposal,
      graph: {
        nodes: [
          { id: "begin", kind: "start" },
          {
            id: "crossing",
            kind: "surface",
            input: "begin",
            x: 9,
            y: -2.55,
            width: 1,
            height: 0.4,
          },
        ],
      },
    } as const;

    expect(
      runPlaytest(validateArtifactSpec(shortCrossing)).clearsGap,
    ).toBe(false);
  });
});
