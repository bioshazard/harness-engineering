import { describe, expect, test } from "bun:test";
import type { ArtifactSpec } from "../lib/artifact";
import {
  compileMechanicGraph,
  createMechanicRuntime,
  stepMechanic,
} from "../lib/game-engine";

const delayedBridge: ArtifactSpec = {
  name: "Delayed Bridge",
  description: "Contact and a short delay deploy a surface.",
  graph: {
    nodes: [
      { id: "approach", kind: "contact", x: 6.5, width: 2 },
      { id: "pause", kind: "delay", input: "approach", seconds: 0.25 },
      {
        id: "bridge",
        kind: "surface",
        input: "pause",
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

describe("trusted mechanic compiler", () => {
  test("compiles only declared graph nodes", () => {
    expect(compileMechanicGraph(delayedBridge)).toEqual(
      delayedBridge.graph.nodes,
    );
  });

  test("resolves contact and delay before activating an actuator", () => {
    const runtime = createMechanicRuntime(delayedBridge);

    expect(stepMechanic(runtime, 0, { x: 6.5, y: -2 }).platforms).toEqual([]);
    expect(stepMechanic(runtime, 0.2, { x: 7, y: -2 }).platforms).toEqual([]);
    expect(stepMechanic(runtime, 0.25, { x: 7, y: -2 }).platforms).toEqual([
      {
        id: "bridge",
        x: 11,
        y: -2.55,
        width: 6,
        height: 0.4,
        deltaX: 0,
        deltaY: 0,
      },
    ]);
  });

  test("keeps a translating surface absent until its input fires", () => {
    const moving = {
      ...delayedBridge,
      graph: {
        nodes: [
          { id: "approach", kind: "contact", x: 6.5, width: 2 },
          {
            id: "ferry",
            kind: "translate",
            input: "approach",
            x: 8,
            y: -2.55,
            width: 3,
            height: 0.4,
            deltaX: 5,
            deltaY: 0,
            duration: 1.2,
          },
        ],
      },
    } satisfies ArtifactSpec;
    const runtime = createMechanicRuntime(moving);

    expect(stepMechanic(runtime, 0, { x: 0, y: -2 }).platforms).toEqual([]);
    expect(stepMechanic(runtime, 0.5, { x: 6.5, y: -2 }).platforms).toEqual([
      {
        id: "ferry",
        x: 8,
        y: -2.55,
        width: 3,
        height: 0.4,
        deltaX: 0,
        deltaY: 0,
      },
    ]);
  });
});
