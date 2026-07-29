import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";

type Slot = {
  name: string;
  fields: string[];
};

type Grammar = {
  status: string;
  production: {
    required_slots: Slot[];
    rules: string[];
  };
};

type Change = {
  id: string;
  set: string;
  product_change: Record<string, Record<string, unknown>>;
};

type Corpus = {
  changes: Change[];
};

export type CheckResult = {
  id: string;
  set: string;
  status: "supported" | "unsupported" | "invalid";
  missingFields: string[];
  missingObligations: string[];
};

function readJson<T>(relativePath: string): T {
  return JSON.parse(
    readFileSync(new URL(relativePath, import.meta.url), "utf8"),
  ) as T;
}

export function grammarHash(): string {
  return createHash("sha256")
    .update(readFileSync(new URL("./grammar.json", import.meta.url)))
    .digest("hex");
}

export function checkChange(grammar: Grammar, change: Change): CheckResult {
  const missingFields = grammar.production.required_slots.flatMap((slot) => {
    const value = change.product_change[slot.name];
    if (!value) {
      return [slot.name];
    }

    return slot.fields
      .filter((field) => {
        const fieldValue = value[field];
        return fieldValue === undefined || fieldValue === null || fieldValue === "";
      })
      .map((field) => `${slot.name}.${field}`);
  });

  const evidence = change.product_change.evidence;
  const missingObligations: string[] = [];
  if (evidence?.status !== "supported") {
    missingObligations.push(
      `No current source satisfies evidence oracle: ${String(evidence?.oracle)}`,
    );
  }

  return {
    id: change.id,
    set: change.set,
    status:
      missingFields.length > 0
        ? "invalid"
        : missingObligations.length > 0
          ? "unsupported"
          : "supported",
    missingFields,
    missingObligations,
  };
}

export function checkCorpus(): CheckResult[] {
  const grammar = readJson<Grammar>("./grammar.json");
  const corpus = readJson<Corpus>("./changes.json");

  if (grammar.status !== "frozen-before-holdout") {
    throw new Error("Grammar is not frozen.");
  }

  return corpus.changes.map((change) => checkChange(grammar, change));
}

if (import.meta.main) {
  console.log(
    JSON.stringify(
      {
        grammarHash: grammarHash(),
        results: checkCorpus(),
      },
      null,
      2,
    ),
  );
}
