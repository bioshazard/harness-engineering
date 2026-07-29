import {describe, expect, test} from "bun:test";
import {checkCorpus, grammarHash} from "./check.ts";

describe("product change grammar", () => {
  test("keeps the frozen grammar identity", () => {
    expect(grammarHash()).toBe(
      "7637d7238776685216097400daec9703e775dca1e238c1c3d2614956bc536781",
    );
  });

  test("represents every change with the frozen production", () => {
    const results = checkCorpus();

    expect(results.every((result) => result.missingFields.length === 0)).toBe(
      true,
    );
  });

  test("supports discovery changes and rejects the unsupported holdout", () => {
    const results = checkCorpus();
    const discovery = results.filter((result) => result.set === "discovery");
    const holdout = results.find((result) => result.set === "holdout");

    expect(discovery.map((result) => result.status)).toEqual([
      "supported",
      "supported",
      "supported",
    ]);
    expect(holdout?.status).toBe("unsupported");
    expect(holdout?.missingObligations).toEqual([
      "No current source satisfies evidence oracle: restart loads an old-created future-scheduled post",
    ]);
  });
});
