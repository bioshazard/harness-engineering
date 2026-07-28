import { access, mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "bun:test";
import { createAutoHandoffExtension } from "../src/extension.js";
import { ObjectStore } from "../../../lib/objects.js";

it("drains the threshold-crossing turn into handoff mode and replaces only automatic compaction", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "auto-handoff-test-"));
  const { api, events, activeTools, sentMessages } = fakePi(["read", "write", "bash"]);
  await createAutoHandoffExtension({
    thresholdTokens: 10,
    temporaryDirectory: tmpdir(),
    handoffInstructions: "Write the handoff.",
  })(api as never);
  const context = fakeContext(cwd, 11);

  await events.get("session_start")!({ reason: "startup" }, context);
  await events.get("turn_end")!({ turnIndex: 0, message: {}, toolResults: [{ toolCallId: "done" }] }, context);

  expect(activeTools.at(-1)).toEqual(["write"]);
  expect(sentMessages).toEqual([{ content: expect.stringContaining("Write the handoff."), deliverAs: "steer" }]);
  expect(await events.get("session_before_compact")!({ reason: "threshold" }, context)).toEqual({ cancel: true });
  expect(await events.get("session_before_compact")!({ reason: "overflow" }, context)).toEqual({ cancel: true });
  expect(await events.get("session_before_compact")!({ reason: "manual" }, context)).toBeUndefined();
});

it("captures the first handoff Markdown write without creating the apparent temporary file", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "auto-handoff-capture-"));
  const temporaryDirectory = await mkdtemp(join(tmpdir(), "auto-handoff-output-"));
  const harness = fakePi(["read", "write", "bash"]);
  await createAutoHandoffExtension({
    thresholdTokens: 10,
    temporaryDirectory,
    handoffInstructions: "Write the handoff.",
  })(harness.api as never);
  const context = fakeContext(cwd, 11, harness.counters);
  await harness.events.get("session_start")!({ reason: "startup" }, context);
  await harness.events.get("turn_end")!({ turnIndex: 0, message: {}, toolResults: [] }, context);

  const apparentPath = join(temporaryDirectory, "handoff.md");
  const result = await (harness.tools.get("write")!.execute as Function)(
    "handoff-write",
    { path: apparentPath, content: "# Continue\n\nKeep the tests green." },
    undefined,
    undefined,
    context,
  );
  expect(result.content[0].text).toContain("Captured Auto-Handoff");
  await expect(access(apparentPath)).rejects.toThrow();

  const marker = JSON.parse(await readFile(join(cwd, ".auto-handoff", "next.json"), "utf8")) as { hash: string };
  const stored = await new ObjectStore(join(cwd, ".auto-handoff", "objects")).getByHash(marker.hash);
  expect(stored.toString("utf8")).toBe("# Continue\n\nKeep the tests green.");

  await harness.events.get("turn_end")!({ turnIndex: 1, message: {}, toolResults: [{ toolCallId: "handoff-write" }] }, context);
  expect(harness.counters.shutdown).toBe(1);
});

it("retries once, then fails closed until explicit recovery", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "auto-handoff-failure-"));
  const harness = fakePi(["read", "write"]);
  await createAutoHandoffExtension({
    thresholdTokens: 10,
    temporaryDirectory: tmpdir(),
    handoffInstructions: "Write the handoff.",
  })(harness.api as never);
  const context = fakeContext(cwd, 11, harness.counters);
  await harness.events.get("session_start")!({ reason: "startup" }, context);

  await harness.events.get("turn_end")!({ turnIndex: 0, message: {}, toolResults: [] }, context);
  await harness.events.get("turn_end")!({ turnIndex: 1, message: {}, toolResults: [] }, context);
  expect(harness.sentMessages).toHaveLength(2);
  expect(harness.sentMessages.at(-1)?.content).toContain("did not write");

  await harness.events.get("turn_end")!({ turnIndex: 2, message: {}, toolResults: [] }, context);
  expect(harness.activeTools.at(-1)).toEqual([]);
  expect(harness.counters.aborted).toBe(1);
  expect(harness.counters.notices.at(-1)).toContain("failed");
  expect(await harness.events.get("input")!({ text: "continue", source: "interactive" }, context)).toEqual({ action: "handled" });

  await (harness.commands.get("auto-handoff")!.handler as Function)("retry", { ...context, isIdle: () => true });
  expect(harness.activeTools.at(-1)).toEqual(["write"]);
  expect(harness.sentMessages).toHaveLength(3);
});

it("seeds a fresh session once from verified hash-only metadata", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "auto-handoff-seed-"));
  const ref = await new ObjectStore(join(cwd, ".auto-handoff", "objects")).put("# Handoff\n\nContinue the implementation.", "text/markdown");
  const harness = fakePi(["read", "write"]);
  await createAutoHandoffExtension({
    thresholdTokens: 10,
    seedHash: ref.hash,
    handoffInstructions: "Write the handoff.",
  })(harness.api as never);
  const context = fakeContext(cwd, 0, harness.counters);

  await harness.events.get("session_start")!({ reason: "startup" }, context);
  await harness.events.get("session_start")!({ reason: "reload" }, context);

  expect(harness.entries).toEqual([{ customType: "auto-handoff", data: { hash: ref.hash } }]);
  expect(harness.sentMessages).toEqual([{
    content: "# Handoff\n\nContinue the implementation.\n\nProceed.",
  }]);
});

function fakePi(initialTools: string[]) {
  const events = new Map<string, Function>();
  const tools = new Map<string, Record<string, unknown>>();
  const commands = new Map<string, Record<string, unknown>>();
  const activeTools: string[][] = [];
  const sentMessages: Array<{ content: string; deliverAs?: string }> = [];
  const entries: Array<{ customType: string; data: unknown }> = [];
  const counters = { aborted: 0, shutdown: 0, notices: [] as string[] };
  let currentTools = [...initialTools];
  return {
    events, tools, commands, activeTools, sentMessages, entries, counters,
    api: {
      on: (name: string, handler: Function) => events.set(name, handler),
      registerTool: (tool: Record<string, unknown>) => tools.set(tool.name as string, tool),
      registerCommand: (name: string, command: Record<string, unknown>) => commands.set(name, command),
      getActiveTools: () => [...currentTools],
      setActiveTools: (names: string[]) => { currentTools = [...names]; activeTools.push([...names]); },
      appendEntry: (customType: string, data: unknown) => entries.push({ customType, data }),
      sendUserMessage: (content: string, options?: { deliverAs?: string }) => {
        sentMessages.push(options?.deliverAs === undefined ? { content } : { content, deliverAs: options.deliverAs });
      },
    },
  };
}

function fakeContext(cwd: string, tokens: number, counters = { aborted: 0, shutdown: 0, notices: [] as string[] }) {
  return {
    cwd,
    model: { provider: "openai-codex", id: "gpt-5.4", contextWindow: 200_000 },
    getContextUsage: () => ({ tokens, contextWindow: 200_000, percent: tokens / 2_000 }),
    isIdle: () => false,
    abort: () => { counters.aborted += 1; },
    shutdown: () => { counters.shutdown += 1; },
    sessionManager: { getEntries: () => [] },
    ui: { notify: (message: string) => { counters.notices.push(message); } },
  };
}
