import { chmod, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, it } from "bun:test";

it("relaunches stock Pi with Codex OAuth defaults and only the handoff hash", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "auto-handoff-launcher-"));
  const target = join(cwd, "target");
  const fakePi = join(cwd, "fake-pi.mjs");
  await writeFile(fakePi, `#!/usr/bin/env bun
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const target = process.cwd();
mkdirSync(target, { recursive: true });
const runs = join(target, "runs.jsonl");
const count = existsSync(runs) ? readFileSync(runs, "utf8").trim().split("\\n").filter(Boolean).length : 0;
appendFileSync(runs, JSON.stringify({ args: process.argv.slice(2), seed: process.env.AUTO_HANDOFF_SEED_HASH }) + "\\n");
if (count === 0) {
  mkdirSync(join(target, ".auto-handoff"), { recursive: true });
  writeFileSync(join(target, ".auto-handoff", "next.json"), JSON.stringify({ hash: "${"a".repeat(64)}" }));
}
`);
  await chmod(fakePi, 0o755);

  const child = Bun.spawn([
    process.execPath,
    resolve("scripts/auto-handoff.mjs"),
    target,
  ], {
    cwd: resolve("."),
    env: { ...process.env, AUTO_HANDOFF_PI_BIN: fakePi },
    stdout: "pipe",
    stderr: "pipe",
  });
  expect(await child.exited).toBe(0);

  const runs = (await readFile(join(target, "runs.jsonl"), "utf8")).trim().split("\n").map((line) => JSON.parse(line) as { args: string[]; seed?: string });
  expect(runs).toHaveLength(2);
  expect(runs[0]!.args).toEqual(expect.arrayContaining([
    "--no-extensions",
    "--extension",
    expect.stringContaining("auto-handoff.ts"),
    "--provider",
    "openai-codex",
    "--model",
    "gpt-5.4",
  ]));
  expect(runs[0]!.seed).toBeUndefined();
  expect(runs[1]!.seed).toBe("a".repeat(64));
});
