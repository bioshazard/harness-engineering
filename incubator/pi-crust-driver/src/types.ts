export type Payload = Record<string, unknown>;

export type Proposal = {
  id: string;
  baseRevision: number;
  payload: Payload;
  payloadHash: string;
  createdAt: string;
};

export type DriverName = "interactive" | "headless";

export type DriverDecision =
  | { kind: "accept" }
  | { kind: "reject"; reason: string }
  | { kind: "pause"; reason: string };

export type FinalDecision = {
  kind: "accept" | "reject";
  driver: DriverName;
  proposalId: string;
  reason?: string;
  createdAt: string;
};

export type Pause = {
  driver: DriverName;
  proposalId: string;
  reason: string;
  createdAt: string;
};

export type Run = {
  id: string;
  revision: number;
  intent: string;
  stage:
    | "awaiting_proposal"
    | "awaiting_decision"
    | "accepted"
    | "rejected";
  proposal?: Proposal;
  pause?: Pause;
  decision?: FinalDecision;
  createdAt: string;
  updatedAt: string;
};

export type ProposalWorker = (input: {
  runId: string;
  intent: string;
}) => Promise<Payload>;
