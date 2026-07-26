import { describe, expect, test } from "bun:test";
import { ProposalCollector } from "../src/pi-worker.js";

describe("Pi proposal collector", () => {
  test("requires exactly one structured proposal", () => {
    const collector = new ProposalCollector();

    expect(() => collector.payload()).toThrow(/no proposal/i);
    collector.submit({
      summary: "Use one durable state.",
      decisions: ["Keep authority outside Pi."],
      unresolved: [],
    });
    expect(collector.payload()).toEqual({
      summary: "Use one durable state.",
      decisions: ["Keep authority outside Pi."],
      unresolved: [],
    });
    expect(() =>
      collector.submit({
        summary: "Second proposal",
        decisions: [],
        unresolved: [],
      }),
    ).toThrow(/exactly one/i);
  });
});
