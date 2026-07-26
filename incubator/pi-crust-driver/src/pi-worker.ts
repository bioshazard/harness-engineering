import { homedir } from "node:os";
import { join } from "node:path";
import {
  AuthStorage,
  createAgentSession,
  DefaultResourceLoader,
  type ExtensionAPI,
  type ExtensionFactory,
  ModelRegistry,
  SessionManager,
  SettingsManager,
} from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import type { Payload, ProposalWorker } from "./types.js";

export type PiProposalPayload = Payload & {
  summary: string;
  decisions: string[];
  unresolved: string[];
};

export class ProposalCollector {
  private proposal?: PiProposalPayload;

  submit(proposal: PiProposalPayload): void {
    if (this.proposal) throw new Error("Pi must submit exactly one proposal");
    this.proposal = structuredClone(proposal);
  }

  payload(): PiProposalPayload {
    if (!this.proposal) throw new Error("Pi returned no proposal");
    return structuredClone(this.proposal);
  }
}

function proposalExtension(collector: ProposalCollector): ExtensionFactory {
  return (pi: ExtensionAPI) => {
    pi.registerTool({
      name: "submit_proposal",
      label: "Submit proposal",
      description:
        "Submit the single structured proposal for durable external review.",
      parameters: Type.Object({
        summary: Type.String(),
        decisions: Type.Array(Type.String()),
        unresolved: Type.Array(Type.String()),
      }),
      async execute(_toolCallId, proposal: PiProposalPayload) {
        collector.submit(proposal);
        return {
          content: [{ type: "text", text: "Proposal recorded." }],
          details: {},
        };
      },
    });
    pi.on("tool_result", (event, context) => {
      if (event.toolName === "submit_proposal") context.abort();
    });
  };
}

export function createPiProposalWorker(options: {
  authPath?: string;
  cwd?: string;
  modelId?: string;
  provider?: string;
  systemPrompt?: string;
} = {}): ProposalWorker {
  const authPath =
    options.authPath ??
    process.env.PI_AUTH_PATH ??
    join(homedir(), ".pi", "agent", "auth.json");
  const cwd = options.cwd ?? process.cwd();
  const provider = options.provider ?? "openai-codex";
  const modelId = options.modelId ?? "gpt-5.4";

  return async ({ runId, intent }) => {
    const authStorage = AuthStorage.create(authPath);
    if (!authStorage.hasAuth(provider)) {
      throw new Error(`No ${provider} authentication configured at ${authPath}`);
    }
    const modelRegistry = ModelRegistry.inMemory(authStorage);
    const model = modelRegistry.find(provider, modelId);
    if (!model) throw new Error(`Pi model not found: ${provider}/${modelId}`);

    const collector = new ProposalCollector();
    const resourceLoader = new DefaultResourceLoader({
      cwd,
      agentDir: cwd,
      extensionFactories: [proposalExtension(collector)],
      noExtensions: true,
      noSkills: true,
      noPromptTemplates: true,
      noThemes: true,
      noContextFiles: true,
      systemPrompt:
        options.systemPrompt ??
        "Turn the intent into one concise shared-understanding proposal. Call submit_proposal exactly once. Record decisions already implied by the intent and genuine unresolved questions. Do not perform work or claim execution.",
    });
    await resourceLoader.reload();

    const { session } = await createAgentSession({
      cwd,
      agentDir: cwd,
      model,
      authStorage,
      modelRegistry,
      resourceLoader,
      tools: ["submit_proposal"],
      sessionManager: SessionManager.inMemory(cwd),
      settingsManager: SettingsManager.inMemory(),
    });

    try {
      await session.prompt(`Run: ${runId}\nIntent:\n${intent}`);
    } finally {
      session.dispose();
    }
    return collector.payload();
  };
}
