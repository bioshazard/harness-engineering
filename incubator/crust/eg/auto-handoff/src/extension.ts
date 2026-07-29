import type { ExtensionAPI, ExtensionFactory } from "@earendil-works/pi-coding-agent";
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

type State = "open" | "handoff" | "retry" | "captured" | "failed";

const DEFAULT_THRESHOLD = 125_000;
const DEFAULT_INSTRUCTIONS = readFileSync(
  fileURLToPath(new URL("../skills/handoff/SKILL.md", import.meta.url)),
  "utf8",
);

export function createAutoHandoffExtension({
  thresholdTokens = DEFAULT_THRESHOLD,
  temporaryDirectory = tmpdir(),
  handoffInstructions = DEFAULT_INSTRUCTIONS,
  seedHash = process.env.AUTO_HANDOFF_SEED_HASH,
}: AutoHandoffOptions = {}): ExtensionFactory {
  temporaryDirectory = resolve(temporaryDirectory);

  return (pi: ExtensionAPI): void => {
    let state: State = "open";
    let ordinaryTools: string[] = [];

    const prompt = (deliverAs?: "steer", retry = false): void => {
      const prefix = retry ? "The handoff turn did not write a temporary Markdown file. Try once more.\n\n" : "";
      const content = `${prefix}${handoffInstructions}\n\nThis is the final turn for the current context. Use only write.`;
      if (deliverAs) pi.sendUserMessage(content, { deliverAs });
      else pi.sendUserMessage(content);
    };

    const begin = (deliverAs?: "steer"): void => {
      if (state !== "open") return;
      state = "handoff";
      pi.setActiveTools(["write"]);
      prompt(deliverAs);
    };

    pi.registerTool({
      name: "write",
      label: "write",
      description: "Write content to a file. During Auto-Handoff, the first temporary Markdown write becomes the handoff.",
      parameters: Type.Object({ path: Type.String(), content: Type.String() }),
      async execute(_callId, params, _signal, _update, ctx) {
        const path = resolve(ctx.cwd, params.path);
        if (state === "captured") throw new Error("Auto-Handoff already captured its handoff");
        if (state === "handoff" || state === "retry") {
          if (!isTemporaryMarkdown(path, temporaryDirectory)) throw new Error("Auto-Handoff requires a Markdown write beneath the operating system temporary directory");
          const ref = await new ObjectStore(join(ctx.cwd, ".auto-handoff", "objects")).put(params.content, "text/markdown");
          state = "captured";
          const marker = join(ctx.cwd, ".auto-handoff", "next.json");
          await mkdir(dirname(marker), { recursive: true });
          await writeFile(marker, `${JSON.stringify({ hash: ref.hash })}\n`, "utf8");
          return { content: [{ type: "text", text: `Captured Auto-Handoff ${ref.hash}` }], details: { hash: ref.hash } };
        }
        if (state === "failed") throw new Error("Auto-Handoff is blocked; retry handoff or use /compact");
        await mkdir(dirname(path), { recursive: true });
        await writeFile(path, params.content, "utf8");
        return { content: [{ type: "text", text: `Successfully wrote ${params.content.length} bytes to ${params.path}` }], details: {} };
      },
    });

    pi.on("session_start", async (_event, ctx) => {
      ordinaryTools = pi.getActiveTools();
      if ((ctx.model?.contextWindow ?? 0) <= thresholdTokens) {
        state = "failed";
        pi.setActiveTools([]);
        ctx.ui.notify(`Auto-Handoff requires a context window larger than ${thresholdTokens} tokens.`, "error");
        return;
      }
      if (seedHash) {
        const hash = seedHash;
        seedHash = undefined;
        try {
          const handoff = await new ObjectStore(join(ctx.cwd, ".auto-handoff", "objects")).getByHash(hash);
          pi.appendEntry("auto-handoff", { hash });
          pi.sendUserMessage(`${handoff.toString("utf8")}\n\nProceed.`);
        } catch (error) {
          state = "failed";
          pi.setActiveTools([]);
          ctx.ui.notify(`Auto-Handoff seed failed: ${error instanceof Error ? error.message : String(error)}`, "error");
        }
      }
    });

    pi.on("turn_end", async (_event, ctx) => {
      if (state === "open") {
        if ((ctx.getContextUsage()?.tokens ?? 0) >= thresholdTokens) begin("steer");
        return;
      }
      if (state === "captured") {
        ctx.shutdown();
        return;
      }
      if (state !== "handoff" && state !== "retry") return;
      if (state === "handoff") {
        state = "retry";
        prompt("steer", true);
        return;
      }
      state = "failed";
      pi.setActiveTools([]);
      ctx.abort();
      ctx.ui.notify("Auto-Handoff failed after two handoff turns. Use /auto-handoff retry or /compact.", "error");
    });

    pi.on("session_before_compact", async (event, ctx) => {
      if (event.reason === "manual") return;
      if (state === "open") begin(ctx.isIdle() ? undefined : "steer");
      return { cancel: true };
    });

    pi.on("session_compact", async (event) => {
      if (event.reason !== "manual") return;
      state = "open";
      pi.setActiveTools(ordinaryTools);
    });

    pi.on("input", async (_event, ctx) => {
      if (state !== "failed") return { action: "continue" };
      ctx.ui.notify("Auto-Handoff is blocked. Use /auto-handoff retry or /compact.", "warning");
      return { action: "handled" };
    });

    pi.registerCommand("auto-handoff", {
      description: "retry a failed handoff",
      handler: async (args, ctx) => {
        if (args.trim() !== "retry" || state !== "failed") {
          ctx.ui.notify("Usage after handoff failure: /auto-handoff retry", "warning");
          return;
        }
        state = "handoff";
        pi.setActiveTools(["write"]);
        prompt();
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
