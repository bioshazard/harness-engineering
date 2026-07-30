import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { generatedCandidate } from "../generated/candidate.ts";
import {
  droppedSiblingMutant,
  interleavedPhaseMutant,
  retainedChainMutant,
} from "../../react-18554/src/mutants.ts";
import { reverseWithinPhaseCandidate } from "../../react-18554/src/alternatives.ts";
import { compileAlignment, serializeBundle } from "../src/compiler.ts";
import type {
  HumanSession,
  LayeredContract,
  ValidatorPlan,
} from "../src/types.ts";
import { validateAlignedCandidate } from "../src/validator.ts";

const session = JSON.parse(
  readFileSync(new URL("../human-session.json", import.meta.url), "utf8"),
) as HumanSession;
const contract = JSON.parse(
  readFileSync(
    new URL("../generated/contract.json", import.meta.url),
    "utf8",
  ),
) as LayeredContract;
const validatorPlan = JSON.parse(
  readFileSync(
    new URL("../generated/validator-plan.json", import.meta.url),
    "utf8",
  ),
) as ValidatorPlan;

describe("human-aligned progressive clamp", () => {
  test("keeps every formal input reproducibly generated from the human session", () => {
    const artifacts = serializeBundle(compileAlignment(session));

    for (const [name, expected] of Object.entries(artifacts)) {
      assert.equal(
        readFileSync(new URL(`../generated/${name}`, import.meta.url), "utf8"),
        expected,
        `${name} is stale or hand-edited`,
      );
    }
  });

  test("turns three product decisions into three traced contract checks", () => {
    const bundle = compileAlignment(session);

    assert.equal(bundle.manifest.humanProductDecisions, 3);
    assert.equal(
      bundle.manifest.caseSpecificFormalArtifactsAuthoredByHuman,
      0,
    );
    assert.deepEqual(
      bundle.validatorPlan.checks.map((check) => check.relation),
      [
        "release-before-acquire",
        "exactly-once",
        "original-chain-detached",
      ],
    );
    assert.equal(bundle.hierarchy.capsules.length, 4);
  });

  test("accepts the generated implementation and traces evidence to answers", () => {
    const receipt = validateAlignedCandidate(
      session,
      contract,
      validatorPlan,
      generatedCandidate,
    );

    assert.equal(receipt.verdict, "valid");
    assert.equal(receipt.checkedCases, 341);
    assert.equal(receipt.trace.length, 3);
    assert.equal(receipt.supportedCapsules.length, 3);
  });

  test("accepts a structurally different implementation within the clamp", () => {
    const receipt = validateAlignedCandidate(
      session,
      contract,
      validatorPlan,
      reverseWithinPhaseCandidate,
    );

    assert.equal(receipt.verdict, "valid");
  });

  for (const [mutant, capsuleId, decisionId] of [
    [
      retainedChainMutant,
      "overlay-original-object-identity",
      "retained-identity",
    ],
    [
      interleavedPhaseMutant,
      "capability-passive-phase-coordination",
      "phase-order",
    ],
    [droppedSiblingMutant, "leaf-complete-effect-scope", "effect-scope"],
  ] as const) {
    test(`rejects ${mutant.id} at its narrowest responsible capsule`, () => {
      const receipt = validateAlignedCandidate(
        session,
        contract,
        validatorPlan,
        mutant,
      );

      assert.equal(receipt.verdict, "invalid");
      assert.equal(
        receipt.violations.some(
          (item) =>
            item.capsuleId === capsuleId && item.decisionId === decisionId,
        ),
        true,
      );
    });
  }

  test("removing a human clamp removes its generated check", () => {
    const relaxed = structuredClone(session);
    const phase = relaxed.decisions.find(
      (decision) => decision.id === "phase-order",
    );
    assert.ok(phase);
    phase.choice = "per-effect-order";
    phase.answer = "Per-effect cleanup then replacement is acceptable.";

    const bundle = compileAlignment(relaxed);

    assert.equal(
      bundle.validatorPlan.checks.some(
        (check) => check.relation === "release-before-acquire",
      ),
      false,
    );
    assert.equal(
      bundle.hierarchy.capsules.some(
        (capsule) =>
          capsule.id === "capability-passive-phase-coordination",
      ),
      false,
    );
  });
});
