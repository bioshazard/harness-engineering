import { access, readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

type Manifest = {
  repository: { name: string };
  changes: Array<{ number: number; set: "discovery" | "validation" }>;
};
type Grammar = {
  version: number;
  derivedOnlyFrom: string[];
  productions: Array<{ id: string; roles: string[] }>;
};
type Normalized = {
  grammarVersion: number;
  changes: Array<{
    id: string;
    set: "discovery" | "validation";
    applications: Array<{
      production: string;
      bindings: Record<string, string>;
    }>;
    validationOutcome?: "success" | "compression-failure";
  }>;
};
type Reconstructed = {
  transitions: Array<{
    id: string;
    set: "discovery" | "validation";
    mergedAt: string;
    before: { commit: string; tree: string; fileCount: number };
    after: { commit: string; tree: string; fileCount: number };
  }>;
};

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const studyArgument = process.argv.indexOf("--study");
if (studyArgument === -1 || !process.argv[studyArgument + 1]) {
  throw new Error("Usage: bun verify.ts --study studies/name");
}
const studyRoot = join(root, process.argv[studyArgument + 1]);
const read = async <T>(path: string): Promise<T> =>
  JSON.parse(await readFile(join(studyRoot, path), "utf8")) as T;
const exists = async (path: string): Promise<boolean> => {
  try {
    await access(join(studyRoot, path));
    return true;
  } catch {
    return false;
  }
};
const manifest = await read<Manifest>("corpus/manifest.json");
const grammar = await read<Grammar>("grammar.json");
const normalized = await read<Normalized>("corpus/normalized-changes.json");

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

assert(manifest.changes.length === 15, "manifest must contain 15 changes");
assert(
  manifest.changes.filter((change) => change.set === "discovery").length === 10,
  "manifest must contain 10 discovery changes"
);
assert(
  manifest.changes.filter((change) => change.set === "validation").length === 5,
  "manifest must contain 5 validation changes"
);
assert(normalized.grammarVersion === grammar.version, "grammar version mismatch");

const expectedIds = manifest.changes.map(
  (change) => `${manifest.repository.name}-pr-${change.number}`
);
assert(
  JSON.stringify(normalized.changes.map((change) => change.id)) ===
    JSON.stringify(expectedIds),
  "normalized IDs or order differ from manifest"
);
const discoveryIds = normalized.changes
  .filter((change) => change.set === "discovery")
  .map((change) => change.id);
assert(
  JSON.stringify(grammar.derivedOnlyFrom) === JSON.stringify(discoveryIds),
  "grammar must derive only from the discovery set"
);

const productions = new Map(
  grammar.productions.map((production) => [production.id, production])
);
for (const change of normalized.changes) {
  assert(change.applications.length > 0, `${change.id} has no grammar application`);
  for (const application of change.applications) {
    const production = productions.get(application.production);
    assert(production, `${change.id} uses unknown production ${application.production}`);
    assert(
      JSON.stringify(Object.keys(application.bindings).sort()) ===
        JSON.stringify([...production.roles].sort()),
      `${change.id} has incomplete roles for ${application.production}`
    );
  }
}

let cacheStatus = "cache not present";
if (await exists("corpus/reconstructed.json")) {
  const reconstructed = await read<Reconstructed>("corpus/reconstructed.json");
  assert(
    JSON.stringify(reconstructed.transitions.map((change) => change.id)) ===
      JSON.stringify(expectedIds),
    "reconstructed IDs or order differ from manifest"
  );
  const discoveryTimes = reconstructed.transitions
    .filter((change) => change.set === "discovery")
    .map((change) => Date.parse(change.mergedAt));
  const validationTimes = reconstructed.transitions
    .filter((change) => change.set === "validation")
    .map((change) => Date.parse(change.mergedAt));
  assert(
    Math.max(...discoveryTimes) < Math.min(...validationTimes),
    "validation changes must be later than discovery changes"
  );
  for (const transition of reconstructed.transitions) {
    assert(/^[0-9a-f]{40}$/.test(transition.before.commit), `${transition.id} bad base`);
    assert(/^[0-9a-f]{40}$/.test(transition.after.commit), `${transition.id} bad head`);
    assert(/^[0-9a-f]{40}$/.test(transition.before.tree), `${transition.id} bad before tree`);
    assert(/^[0-9a-f]{40}$/.test(transition.after.tree), `${transition.id} bad after tree`);
    assert(transition.before.fileCount > 0, `${transition.id} empty before tree`);
    assert(transition.after.fileCount > 0, `${transition.id} empty after tree`);
  }
  cacheStatus = "reconstruction verified";
}
if (await exists("corpus/raw/github")) {
  const rawFiles = (
    await readdir(join(studyRoot, "corpus", "raw", "github"))
  ).filter((name) => /^pr-\d+\.json$/.test(name));
  assert(rawFiles.length === 15, "raw source record count must be 15");
  cacheStatus += "; raw records verified";
}

const validation = normalized.changes.filter(
  (change) => change.set === "validation"
);
assert(
  validation.every((change) => change.validationOutcome),
  "every validation change needs an outcome"
);

const successes = validation.filter(
  (change) => change.validationOutcome === "success"
).length;
const failures = validation.length - successes;
process.stdout.write(
  `verified 10 discovery + 5 validation changes; ${grammar.productions.length} productions; ${successes} successes; ${failures} compression failure; ${cacheStatus}\n`
);
