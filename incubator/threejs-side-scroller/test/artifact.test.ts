import { describe, expect, test } from "bun:test";
import { validateArtifactSpec, type ArtifactSpec } from "../lib/artifact";

const validArtifact: ArtifactSpec = {
  name: "Pocket Bridge",
  description: "A compact bridge deployed by the start signal.",
  graph: {
    nodes: [
      { id: "begin", kind: "start" },
      {
        id: "bridge",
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

describe("artifact harness grammar", () => {
  test("accepts a bounded acyclic graph", () => {
    expect(validateArtifactSpec(validArtifact)).toEqual(validArtifact);
  });

  test("rejects capabilities outside the node grammar", () => {
    expect(() =>
      validateArtifactSpec({
        ...validArtifact,
        graph: {
          nodes: [
            { id: "begin", kind: "start" },
            { id: "escape", kind: "run_shell", input: "begin" },
          ],
        },
      }),
    ).toThrow("kind is invalid");
  });

  test("rejects cyclic logic", () => {
    expect(() =>
      validateArtifactSpec({
        ...validArtifact,
        graph: {
          nodes: [
            { id: "a", kind: "delay", input: "b", seconds: 0.1 },
            { id: "b", kind: "delay", input: "a", seconds: 0.1 },
            {
              id: "bridge",
              kind: "surface",
              input: "a",
              x: 11,
              y: -2.55,
              width: 6,
              height: 0.4,
            },
          ],
        },
      }),
    ).toThrow("acyclic");
  });

  test("rejects actuator chaining", () => {
    expect(() =>
      validateArtifactSpec({
        ...validArtifact,
        graph: {
          nodes: [
            { id: "begin", kind: "start" },
            validArtifact.graph.nodes[1],
            {
              id: "second",
              kind: "surface",
              input: "bridge",
              x: 12,
              y: -2.55,
              width: 2,
              height: 0.4,
            },
          ],
        },
      }),
    ).toThrow("cannot use actuator");
  });

  test("rejects undeclared fields", () => {
    expect(() =>
      validateArtifactSpec({
        ...validArtifact,
        script: "globalThis.doAnything()",
      }),
    ).toThrow("unknown fields");
  });

  test("rejects geometry outside engine budgets", () => {
    expect(() =>
      validateArtifactSpec({
        ...validArtifact,
        parts: [{ ...validArtifact.parts[0], scale: [1000, 1, 1] }],
      }),
    ).toThrow("scale");
  });
});
