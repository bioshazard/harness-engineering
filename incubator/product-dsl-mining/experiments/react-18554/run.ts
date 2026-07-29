import { readFileSync } from "node:fs";
import { reverseWithinPhaseCandidate } from "./src/alternatives.ts";
import { llmCandidate } from "./src/candidate.ts";
import {
  droppedSiblingMutant,
  interleavedPhaseMutant,
  retainedChainMutant,
} from "./src/mutants.ts";
import type {
  EffectCandidate,
  LayeredContract,
  ValidationReceipt,
} from "./src/types.ts";
import { validate } from "./src/validator.ts";

const contract = JSON.parse(
  readFileSync(new URL("./contract.json", import.meta.url), "utf8"),
) as LayeredContract;

function summary(receipt: ValidationReceipt) {
  return {
    candidate: receipt.candidateId,
    verdict: receipt.verdict,
    checkedCases: receipt.checkedCases,
    violations: [...new Set(
      receipt.violations.map((violation) => violation.relation),
    )],
    unknownRelations: receipt.unknownRelations,
    bindings: receipt.bindings,
  };
}

const candidates: EffectCandidate[] = [
  llmCandidate,
  reverseWithinPhaseCandidate,
  retainedChainMutant,
  interleavedPhaseMutant,
  droppedSiblingMutant,
];
const strongerContract = structuredClone(contract);
strongerContract.layers.evidence.relations.push("context-identity");

process.stdout.write(
  `${JSON.stringify(
    {
      experiment: contract.id,
      finiteClaim:
        "all 341 acyclic batches of zero through four effects and four effect variants",
      results: candidates.map((candidate) =>
        summary(validate(contract, candidate)),
      ),
      unsupportedClaim: summary(validate(strongerContract, llmCandidate)),
    },
    null,
    2,
  )}\n`,
);
