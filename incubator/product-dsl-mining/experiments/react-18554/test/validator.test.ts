import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { reverseWithinPhaseCandidate } from "../src/alternatives.ts";
import { llmCandidate } from "../src/candidate.ts";
import {
  droppedSiblingMutant,
  interleavedPhaseMutant,
  retainedChainMutant,
} from "../src/mutants.ts";
import type { LayeredContract } from "../src/types.ts";
import { validate } from "../src/validator.ts";

const contract = JSON.parse(
  readFileSync(new URL("../contract.json", import.meta.url), "utf8"),
) as LayeredContract;

describe("layered product contract validation", () => {
  test("accepts an implementation that releases before acquiring and detaches the original chain", () => {
    const receipt = validate(contract, llmCandidate);

    assert.equal(receipt.verdict, "valid");
    assert.equal(receipt.checkedCases, 341);
    assert.deepEqual(receipt.violations, []);
    assert.deepEqual(receipt.unknownRelations, []);
    assert.match(receipt.bindings.contractHash, /^[0-9a-f]{64}$/);
    assert.match(receipt.bindings.candidateHash, /^[0-9a-f]{64}$/);
    assert.equal(
      receipt.bindings.verifierId,
      "react-effect-bounded-validator-v2",
    );
  });

  test("accepts a different private order within each constrained phase", () => {
    const receipt = validate(contract, reverseWithinPhaseCandidate);

    assert.equal(receipt.verdict, "valid");
    assert.deepEqual(receipt.violations, []);
  });

  test("rejects correct visible ordering when processed ownership links remain", () => {
    const receipt = validate(contract, retainedChainMutant);

    assert.equal(receipt.verdict, "invalid");
    assert.equal(
      receipt.violations.some(
        (violation) => violation.relation === "original-chain-detached",
      ),
      true,
    );
    assert.equal(
      receipt.violations.some(
        (violation) => violation.relation === "release-before-acquire",
      ),
      false,
    );
  });

  test("rejects per-effect release and acquire interleaving across the batch", () => {
    const receipt = validate(contract, interleavedPhaseMutant);

    assert.equal(receipt.verdict, "invalid");
    assert.equal(
      receipt.violations.some(
        (violation) => violation.relation === "release-before-acquire",
      ),
      true,
    );
  });

  test("rejects a detached batch that silently skips sibling effects", () => {
    const receipt = validate(contract, droppedSiblingMutant);

    assert.equal(receipt.verdict, "invalid");
    assert.equal(
      receipt.violations.some(
        (violation) => violation.relation === "exactly-once",
      ),
      true,
    );
  });

  test("returns unknown when the contract requires an unsupported relation", () => {
    const strongerContract: LayeredContract = structuredClone(contract);
    strongerContract.layers.evidence.relations.push("context-identity");

    const receipt = validate(strongerContract, llmCandidate);

    assert.equal(receipt.verdict, "unknown");
    assert.deepEqual(receipt.violations, []);
    assert.deepEqual(receipt.unknownRelations, ["context-identity"]);
  });
});
