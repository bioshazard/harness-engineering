import type { ExtensionAPI, ExtensionContext, ExtensionFactory } from "@earendil-works/pi-coding-agent";
import { readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { Type } from "typebox";
import { ObjectStore } from "../../../lib/objects.js";

export interface AutoHandoffOptions {
  thresholdTokens?: number;
  temporaryDirectory?: string;
  handoffInstructions?: string;
  seedHash?: string;
}

type State = "OPEN" | "HANDOFF_RUNNING" | "HANDOFF_FAILED";

const DEFAULT_THRESHOLD = 125_000;
const DEFAULT_INSTRUCTIONS = readFileSync(
  fileURLToPath(new URL("../skills/handoff/SKILL.md", import.meta.url)),
  "utf8",
);

export function createAutoHandoffExtension(options: AutoHandoffOptions = {}): ExtensionFactory {
  const thresholdTokens = options.thresholdTokens ?? thresholdFromEnvironment();
  const temporaryDirectory = resolve(options.temporaryDirectory ?? tmpdir());
  const handoffInstructions = options.handoffInstructions ?? DEFAULT_INSTRUCTIONS;
  const seedHash = options.seedHash ?? process.env.AUTO_HANDOFF_SEED_HASH;

  return (pi: ExtensionAPI): void => {
    let state: State = "OPEN";
    let ordinaryTools: string[] = [];
    let capturedHash: string | undefined;
    let attempts = 0;
    let seeded = false;

    const promptHandoff = (deliverAs?: "steer" | "followUp", retry = false): void => {
      const prefix = retry ? "The handoff turn did not write a temporary Markdown file. Try once more.\n\n" : "";
      const content = `${prefix}${handoffInstructions}\n\nThis is the final turn for the current context. Use only write.`;
      if (deliverAs) pi.sendUserMessage(content, { deliverAs });
      else pi.sendUserMessage(content);
    };

    const beginHandoff = (ctx: ExtensionContext, deliverAs?: "steer" | "followUp"): void => {
      if (state !== "OPEN") return;
      state = "HANDOFF_RUNNING";
      attempts = 0;
      capturedHash = undefined;
      pi.setActiveTools(["write"]);
      promptHandoff(deliverAs);
      ctx.ui.notify(`Auto-Handoff started at ${ctx.getContextUsage()?.tokens ?? "unknown"} context tokens.`, "info");
    };

    pi.registerTool({
      name: "write",
      label: "write",
      description: "Write content to a file. During Auto-Handoff, the first temporary Markdown write becomes the handoff.",
      parameters: Type.Object({ path: Type.String(), content: Type.String() }),
      async execute(_callId, params, _signal, _update, ctx) {
        const path = resolve(ctx.cwd, params.path);
        if (state === "HANDOFF_RUNNING") {
          if (capturedHash) throw new Error("Auto-Handoff already captured its handoff");
          if (!isTemporaryMarkdown(path, temporaryDirectory)) throw new Error("Auto-Handoff requires a Markdown write beneath the operating system temporary directory");
          const store = new ObjectStore(join(ctx.cwd, ".auto-handoff", "objects"));
          const ref = await store.put(params.content, "text/markdown");
          capturedHash = ref.hash;
          const marker = join(ctx.cwd, ".auto-handoff", "next.json");
          await mkdir(dirname(marker), { recursive: true });
          await writeFile(marker, `${JSON.stringify({ hash: ref.hash })}\n`, "utf8");
          return { content: [{ type: "text", text: `Captured Auto-Handoff ${ref.hash}` }], details: { hash: ref.hash } };
        }
        if (state === "HANDOFF_FAILED") throw new Error("Auto-Handoff is blocked; retry handoff or use /compact");
        await mkdir(dirname(path), { recursive: true });
        await writeFile(path, params.content, "utf8");
        return { content: [{ type: "text", text: `Successfully wrote ${params.content.length} bytes to ${params.path}` }], details: {} };
      },
    });

    pi.on("session_start", async (_event, ctx) => {
      ordinaryTools = pi.getActiveTools();
      if ((ctx.model?.contextWindow ?? 0) <= thresholdTokens) {
        state = "HANDOFF_FAILED";
        pi.setActiveTools([]);
        ctx.ui.notify(`Auto-Handoff requires a context window larger than ${thresholdTokens} tokens.`, "error");
        return;
      }
      if (seedHash && !seeded) {
        try {
          const handoff = await new ObjectStore(join(ctx.cwd, ".auto-handoff", "objects")).getByHash(seedHash);
          seeded = true;
          pi.appendEntry("auto-handoff", { hash: seedHash });
          pi.sendUserMessage(`${handoff.toString("utf8")}\n\nProceed.`);
        } catch (error) {
          state = "HANDOFF_FAILED";
          pi.setActiveTools([]);
          ctx.ui.notify(`Auto-Handoff seed failed: ${message(error)}`, "error");
        }
      }
    });

    pi.on("turn_end", async (_event, ctx) => {
      if (state === "OPEN") {
        const usage = ctx.getContextUsage();
        if (usage?.tokens !== null && usage?.tokens !== undefined && usage.tokens >= thresholdTokens) beginHandoff(ctx, "steer");
        return;
      }
      if (state !== "HANDOFF_RUNNING") return;
      if (capturedHash) {
        ctx.shutdown();
        return;
      }
      if (attempts === 0) {
        attempts = 1;
        promptHandoff("steer", true);
        return;
      }
      state = "HANDOFF_FAILED";
      pi.setActiveTools([]);
      ctx.abort();
      ctx.ui.notify("Auto-Handoff failed after two handoff turns. Use /auto-handoff retry or /compact.", "error");
    });

    pi.on("session_before_compact", async (event, ctx) => {
      if (event.reason === "manual") return;
      if (state === "OPEN") beginHandoff(ctx, ctx.isIdle() ? undefined : "steer");
      return { cancel: true };
    });

    pi.on("session_compact", async (event) => {
      if (event.reason !== "manual") return;
      state = "OPEN";
      attempts = 0;
      capturedHash = undefined;
      pi.setActiveTools(ordinaryTools);
    });

    pi.on("input", async (_event, ctx) => {
      if (state !== "HANDOFF_FAILED") return { action: "continue" };
      ctx.ui.notify("Auto-Handoff is blocked. Use /auto-handoff retry or /compact.", "warning");
      return { action: "handled" };
    });

    pi.registerCommand("auto-handoff", {
      description: "status | retry",
      handler: async (args, ctx) => {
        const verb = args.trim() || "status";
        if (verb === "status") {
          ctx.ui.notify(`Auto-Handoff state: ${state}`, "info");
          return;
        }
        if (verb !== "retry") {
          ctx.ui.notify("Usage: /auto-handoff [status|retry]", "warning");
          return;
        }
        if (state !== "HANDOFF_FAILED") {
          ctx.ui.notify("Auto-Handoff retry is available only after handoff failure.", "warning");
          return;
        }
        state = "HANDOFF_RUNNING";
        attempts = 0;
        capturedHash = undefined;
        pi.setActiveTools(["write"]);
        promptHandoff();
      },
    });
  };
}

export default createAutoHandoffExtension();

function isTemporaryMarkdown(path: string, temporaryDirectory: string): boolean {
  if (extname(path).toLowerCase() !== ".md") return false;
  const child = relative(temporaryDirectory, path);
  return child !== "" && child !== ".." && !child.startsWith(`..${sep}`) && !isAbsolute(child);
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function thresholdFromEnvironment(): number {
  const raw = process.env.AUTO_HANDOFF_THRESHOLD_TOKENS;
  if (raw === undefined) return DEFAULT_THRESHOLD;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error("AUTO_HANDOFF_THRESHOLD_TOKENS must be a positive integer");
  }
  return value;
}
