import { chmod, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "bun:test";
import { ObjectStore } from "../lib/objects.js";

it("stores once and verifies reads by reference or hash", async () => {
  const root = await mkdtemp(join(tmpdir(), "crust-objects-"));
  const store = new ObjectStore(root);
  const ref = await store.put("# handoff", "text/markdown");

  expect((await store.get(ref)).toString("utf8")).toBe("# handoff");
  expect((await store.getByHash(ref.hash)).toString("utf8")).toBe("# handoff");

  const path = join(root, ref.hash.slice(0, 2), ref.hash.slice(2));
  await chmod(path, 0o644);
  await writeFile(path, "tampered");
  await expect(store.getByHash(ref.hash)).rejects.toThrow(/verification/i);
});
