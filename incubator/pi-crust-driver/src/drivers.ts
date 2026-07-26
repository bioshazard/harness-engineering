import type { Control } from "./control.js";
import type {
  DriverDecision,
  DriverName,
  Proposal,
  ProposalWorker,
  Run,
} from "./types.js";

type DriveInput = {
  control: Control;
  runId: string;
  worker: ProposalWorker;
};

async function ensureProposal(input: DriveInput): Promise<Run> {
  let run = input.control.run(input.runId);
  if (run.stage === "awaiting_proposal") {
    const payload = await input.worker({ runId: run.id, intent: run.intent });
    run = input.control.propose(run.id, run.revision, payload);
  }
  return run;
}

function applyDecision(
  control: Control,
  run: Run,
  driver: DriverName,
  decision: DriverDecision,
): Run {
  if (run.stage !== "awaiting_decision" || !run.proposal) return run;
  if (decision.kind === "pause") {
    return control.pause(
      run.id,
      run.revision,
      run.proposal.id,
      driver,
      decision.reason,
    );
  }
  return control.decide(
    run.id,
    run.revision,
    run.proposal.id,
    driver,
    decision,
  );
}

export async function driveInteractive(
  input: DriveInput & {
    decide: (proposal: Proposal) => Promise<DriverDecision>;
  },
): Promise<Run> {
  const run = await ensureProposal(input);
  if (run.stage !== "awaiting_decision" || !run.proposal) return run;
  return applyDecision(
    input.control,
    run,
    "interactive",
    await input.decide(structuredClone(run.proposal)),
  );
}

export async function driveHeadless(
  input: DriveInput & {
    policy: (proposal: Proposal) => DriverDecision;
  },
): Promise<Run> {
  const run = await ensureProposal(input);
  if (run.stage !== "awaiting_decision" || !run.proposal) return run;
  return applyDecision(
    input.control,
    run,
    "headless",
    input.policy(structuredClone(run.proposal)),
  );
}
