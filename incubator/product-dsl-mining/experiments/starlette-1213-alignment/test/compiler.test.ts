import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import {
  compileDecisions,
  serializeDecisions,
  type AnswerSet,
  type QuestionCatalog,
} from "../../../src/decision-compiler.ts";

const catalog = JSON.parse(
  readFileSync(new URL("../question-catalog.json", import.meta.url), "utf8"),
) as QuestionCatalog;
const answers = JSON.parse(
  readFileSync(new URL("../human-answers.json", import.meta.url), "utf8"),
) as AnswerSet;

describe("product-neutral decision compiler", () => {
  test("lowers plain answers through machine-discovered options", () => {
    const compiled = compileDecisions(catalog, answers);

    assert.equal(compiled.contract.intent, catalog.intent);
    assert.equal(compiled.contract.capsules.length, 3);
    assert.deepEqual(
      compiled.validatorPlan.checks.map((check) => check.relation.kind),
      ["same-identity", "same-identity", "distinct-identity"],
    );
    assert.deepEqual(
      compiled.trace.map((item) => item.answer),
      answers.answers.map((item) => item.answer),
    );
  });

  test("human answers contain no formal claims or validator syntax", () => {
    for (const answer of answers.answers) {
      assert.deepEqual(
        Object.keys(answer).sort(),
        ["answer", "choiceId", "questionId"],
      );
    }
  });

  test("keeps generated formal artifacts reproducible", () => {
    const artifacts = serializeDecisions(compileDecisions(catalog, answers));

    for (const [name, expected] of Object.entries(artifacts)) {
      assert.equal(
        readFileSync(new URL(`../generated/${name}`, import.meta.url), "utf8"),
        expected,
        `${name} is stale or hand-edited`,
      );
    }
  });

  test("keeps Starlette semantics out of the shared compiler", () => {
    const source = readFileSync(
      new URL("../../../src/decision-compiler.ts", import.meta.url),
      "utf8",
    );

    assert.doesNotMatch(source, /starlette|portal|event.?loop|lifespan/i);
  });
});
