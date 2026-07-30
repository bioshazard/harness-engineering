import { readFileSync, writeFileSync } from "node:fs";
import {
  compileDecisions,
  type AnswerSet,
  type QuestionCatalog,
} from "../../src/decision-compiler.ts";

type IntegrationResult = {
  baseCommit: string;
  historicalHead: string;
  publicSeam: string;
  results: Array<{
    id: string;
    verdict: "valid" | "invalid" | "unknown";
    expectedVerdict: "valid" | "invalid";
    sourceCommit: string;
    patches: Array<{ name: string; sha256: string }>;
    checks: Array<{
      name: string;
      exitCode: number;
      summary: string | null;
    }>;
  }>;
};

const readJson = <T>(path: string): T =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")) as T;
const lines = (path: string): number =>
  readFileSync(new URL(path, import.meta.url), "utf8")
    .trimEnd()
    .split("\n").length;

const catalog = readJson<QuestionCatalog>("./question-catalog.json");
const answers = readJson<AnswerSet>("./human-answers.json");
const integration = readJson<IntegrationResult>(
  "./generated/integration-result.json",
);
const compiled = compileDecisions(catalog, answers);
const mismatches = integration.results.filter(
  (result) => result.verdict !== result.expectedVerdict,
);
if (mismatches.length > 0) {
  throw new Error(
    `Integration evidence has ${mismatches.length} unexpected verdicts`,
  );
}

const humanAnswerWords = answers.answers.reduce(
  (sum, answer) => sum + answer.answer.trim().split(/\s+/).length,
  0,
);
const sharedCompilerLines = lines("../../src/decision-compiler.ts");
const caseSpecificHarnessLines = [
  "./generate.ts",
  "./run.ts",
  "./verify.py",
  "./integration/test_context_affinity.py",
].reduce((sum, path) => sum + lines(path), 0);
const result = {
  experiment: "starlette-1213-human-aligned-actual-patch",
  question:
    "Does the alignment clamp transfer to a second domain and an actual repository patch without product rules in the compiler?",
  measurements: {
    capturedProductDecisions: answers.answers.length,
    plainAnswerWords: humanAnswerWords,
    humanAuthoredFormalArtifacts: 0,
    caseSpecificCompilerRules: 0,
    newSharedCompilerLines: sharedCompilerLines,
    caseSpecificHarnessLines,
    actualRepositoryStatesChecked: integration.results.length,
    acceptableImplementationsAccepted: integration.results.filter(
      (item) => item.expectedVerdict === "valid" && item.verdict === "valid",
    ).length,
    semanticNegativesRejected: integration.results.filter(
      (item) => item.expectedVerdict === "invalid" && item.verdict === "invalid",
    ).length,
    unsupportedClaims: integration.results.filter(
      (item) => item.verdict === "unknown",
    ).length,
  },
  bindings: {
    baseCommit: integration.baseCommit,
    historicalHead: integration.historicalHead,
    publicSeam: integration.publicSeam,
  },
  decisionTrace: compiled.trace,
  repositoryEvidence: integration.results,
  conclusion:
    "The clamp transferred behaviorally: a generated patch and the historical implementation satisfy the same public contract while the base and two mutants fail. The product-neutral compiler contains no Starlette rules. The strongest reuse claim remains unproven because that shared compiler was extracted during this experiment rather than reused unchanged from React.",
  limitations: [
    "The implementation agent reconstructed both questions and plain answers from historical artifacts; no live human elicitation occurred.",
    "The same agent authored the question options, generated patch, integration adapter, and mutants.",
    "The historical target diff was already present in the mined corpus and was not blinded.",
    "The adapter and relevant existing TestClient tests run under asyncio, not Trio; cancellation and the complete Starlette suite remain out of scope.",
    "A third domain must reuse decision-compiler.ts unchanged before infrastructure amortization is credible.",
  ],
};

const markdown = `# Starlette #1213 Alignment Receipt

## Outcome

- Captured product decisions: ${result.measurements.capturedProductDecisions} (${result.measurements.plainAnswerWords} plain-language words)
- Human-authored formal artifacts: ${result.measurements.humanAuthoredFormalArtifacts}
- Case-specific compiler rules: ${result.measurements.caseSpecificCompilerRules}
- New shared compiler: ${result.measurements.newSharedCompilerLines} lines
- Case-specific harness: ${result.measurements.caseSpecificHarnessLines} lines
- Actual repository states checked: ${result.measurements.actualRepositoryStatesChecked}
- Acceptable implementations accepted: ${result.measurements.acceptableImplementationsAccepted}/2
- Base and semantic mutants rejected: ${result.measurements.semanticNegativesRejected}/3
- Unsupported claims: ${result.measurements.unsupportedClaims}

## Decision trace

| Human answer | Generated capsule | Claim |
| --- | --- | --- |
${compiled.trace
  .map(
    (item) =>
      `| ${item.answer} | \`${item.capsuleId}\` | ${item.claim} |`,
  )
  .join("\n")}

## Repository evidence

| State | Verdict | Commit or patch |
| --- | --- | --- |
${integration.results
  .map((item) => {
    const identity =
      item.patches.length > 0
        ? item.patches.map((patch) => `\`${patch.name}\``).join(" + ")
        : `\`${item.sourceCommit.slice(0, 12)}\``;
    return `| ${item.id} | ${item.verdict} | ${identity} |`;
  })
  .join("\n")}

## Conclusion

${result.conclusion}

## Limits

${result.limitations.map((item) => `- ${item}`).join("\n")}
`;

writeFileSync(
  new URL("./generated/result.json", import.meta.url),
  `${JSON.stringify(result, null, 2)}\n`,
);
writeFileSync(
  new URL("./generated/receipt.md", import.meta.url),
  markdown,
);
process.stdout.write(markdown);
