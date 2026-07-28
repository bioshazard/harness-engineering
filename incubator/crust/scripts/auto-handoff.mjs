#!/usr/bin/env bun
import { mkdirSync, readFileSync, unlinkSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

const root = resolve(import.meta.dirname, "..");
const target = resolve(process.argv[2] ?? ".");
const extraArgs = process.argv.slice(3);
const pi = process.env.AUTO_HANDOFF_PI_BIN ?? resolve(root, "node_modules/.bin/pi");
const extension = resolve(root, ".pi/extensions/auto-handoff.ts");
const marker = resolve(target, ".auto-handoff/next.json");

mkdirSync(target, { recursive: true });
let seed = consumeMarker();

for (;;) {
  const env = { ...process.env };
  if (seed) env.AUTO_HANDOFF_SEED_HASH = seed;
  else delete env.AUTO_HANDOFF_SEED_HASH;

  const result = spawnSync(pi, [
    "--no-extensions",
    "--extension", extension,
    "--provider", "openai-codex",
    "--model", "gpt-5.4",
    ...extraArgs,
  ], {
    cwd: target,
    env,
    stdio: "inherit",
  });

  if (result.error) throw result.error;
  const next = consumeMarker();
  if (!next) process.exit(result.status ?? 1);
  seed = next;
}

function consumeMarker() {
  try {
    const value = JSON.parse(readFileSync(marker, "utf8"));
    if (typeof value.hash !== "string" || !/^[a-f0-9]{64}$/.test(value.hash)) {
      throw new Error(`Invalid Auto-Handoff marker: ${marker}`);
    }
    unlinkSync(marker);
    return value.hash;
  } catch (error) {
    if (error?.code === "ENOENT") return undefined;
    throw error;
  }
}
