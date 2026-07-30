import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import {
  compileDecisions,
  serializeDecisions,
  type AnswerSet,
  type QuestionCatalog,
} from "../../src/decision-compiler.ts";

const catalog = JSON.parse(
  readFileSync(new URL("./question-catalog.json", import.meta.url), "utf8"),
) as QuestionCatalog;
const answers = JSON.parse(
  readFileSync(new URL("./human-answers.json", import.meta.url), "utf8"),
) as AnswerSet;
const artifacts = serializeDecisions(compileDecisions(catalog, answers));
const output = new URL("./generated/", import.meta.url);

mkdirSync(output, { recursive: true });
for (const [name, contents] of Object.entries(artifacts)) {
  writeFileSync(new URL(name, output), contents);
}

process.stdout.write(
  `Generated ${Object.keys(artifacts).length} formal artifacts from ${answers.answers.length} human answers.\n`,
);
