import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const cli = join(root, "src", "cli.ts");
const directories: string[] = [];

afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true }),
    ),
  );
});

async function invoke(
  statePath: string,
  ...args: string[]
): Promise<{ exitCode: number; stdout: string; stderr: string }> {
  const child = Bun.spawn({
    cmd: [process.execPath, cli, ...args],
    env: { ...process.env, TODO_FILE: statePath },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { exitCode, stdout, stderr };
}

describe("todo CLI", () => {
  test("state survives separate invocations", async () => {
    const directory = await mkdtemp(join(tmpdir(), "todo-cli-"));
    directories.push(directory);
    const statePath = join(directory, "todos.json");

    expect(await invoke(statePath, "add", "buy", "milk")).toMatchObject({
      exitCode: 0,
      stdout: "Added 1: buy milk\n",
      stderr: "",
    });
    expect(await invoke(statePath, "add", "write", "proof")).toMatchObject({
      exitCode: 0,
      stdout: "Added 2: write proof\n",
      stderr: "",
    });
    expect(await invoke(statePath, "done", "1")).toMatchObject({
      exitCode: 0,
      stdout: "Completed 1\n",
      stderr: "",
    });
    expect(
      await invoke(statePath, "rename", "2", "write", "formal", "proof"),
    ).toMatchObject({
      exitCode: 0,
      stdout: "Renamed 2: write formal proof\n",
      stderr: "",
    });
    expect(await invoke(statePath, "list")).toMatchObject({
      exitCode: 0,
      stdout: "[x] 1 buy milk\n[ ] 2 write formal proof\n",
      stderr: "",
    });
  });

  test("a missing identity changes nothing", async () => {
    const directory = await mkdtemp(join(tmpdir(), "todo-cli-"));
    directories.push(directory);
    const statePath = join(directory, "todos.json");
    await invoke(statePath, "add", "keep me");

    expect(await invoke(statePath, "done", "99")).toMatchObject({
      exitCode: 1,
      stdout: "",
      stderr: "Todo 99 not found\n",
    });
    expect(await invoke(statePath, "rename", "99", "changed")).toMatchObject({
      exitCode: 1,
      stdout: "",
      stderr: "Todo 99 not found\n",
    });
    expect((await invoke(statePath, "list")).stdout).toBe("[ ] 1 keep me\n");
  });
});
