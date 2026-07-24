import { afterAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type { ArtifactSpec } from "../lib/artifact";
import { listArtifacts, saveArtifact } from "../lib/store";

const dataRoot = await mkdtemp(join(tmpdir(), "threejs-side-scroller-"));
process.env.GAME_DATA_DIR = dataRoot;

afterAll(async () => {
  await rm(dataRoot, { recursive: true, force: true });
});

describe("saved objects", () => {
  test("lists a saved object for another run", async () => {
    const spec: ArtifactSpec = {
      name: "Replay Bridge",
      description: "A bridge saved for another run.",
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

    const saved = await saveArtifact({
      prompt: "make a replayable bridge",
      model: "test/model",
      spec,
    });
    const replayable = await listArtifacts();

    expect(saved.receipt.specHash).toHaveLength(64);
    expect(saved.receipt.playtest.clearsGap).toBe(true);
    expect(replayable).toEqual([saved]);
  });

  test("safe objects remain replayable when they do not cross the gap", async () => {
    const spec: ArtifactSpec = {
      name: "Tiny Plank",
      description: "A safe plank that is much too short.",
      graph: {
        nodes: [
          { id: "begin", kind: "start" },
          {
            id: "plank",
            kind: "surface",
            input: "begin",
            x: 9,
            y: -2.55,
            width: 1,
            height: 0.4,
          },
        ],
      },
      parts: [
        {
          primitive: "box",
          position: [0, 0, 0],
          scale: [1, 0.3, 2],
          rotation: [0, 0, 0],
          color: "#ff6b9f",
        },
      ],
    };

    const saved = await saveArtifact({
      prompt: "make a useless little plank",
      model: "test/model",
      spec,
    });

    expect(saved.receipt.playtest.clearsGap).toBe(false);
    expect((await listArtifacts()).some((artifact) => artifact.id === saved.id)).toBe(
      true,
    );
  });
});
