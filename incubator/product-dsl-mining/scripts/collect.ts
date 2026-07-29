import { spawnSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

type Manifest = {
  repository: { owner: string; name: string; url: string };
  changes: Array<{
    number: number;
    set: "discovery" | "validation";
    references: number[];
  }>;
};

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const studyArgument = process.argv.indexOf("--study");
if (studyArgument === -1 || !process.argv[studyArgument + 1]) {
  throw new Error("Usage: bun collect.ts --study studies/name");
}
const studyRoot = join(root, process.argv[studyArgument + 1]);
const manifest = JSON.parse(
  await readFile(join(studyRoot, "corpus", "manifest.json"), "utf8")
) as Manifest;
const repository = `${manifest.repository.owner}/${manifest.repository.name}`;
const rawDirectory = join(studyRoot, "corpus", "raw", "github");
const redactionPolicy = {
  id: "credential-shaped-strings-v1",
  replacements: [
    "Bearer tokens of 20 or more token characters",
    "OAUTH2_ACCESS_TOKEN assignment values"
  ]
};

function redact(value: unknown): unknown {
  if (typeof value === "string") {
    return value
      .replace(
        /(Bearer\s+)[A-Za-z0-9._~-]{20,}/g,
        "$1[REDACTED_CREDENTIAL_SHAPED_STRING]"
      )
      .replace(
        /(OAUTH2_ACCESS_TOKEN\s*=\s*['"])[^'"]+(['"])/g,
        "$1[REDACTED_CREDENTIAL_SHAPED_STRING]$2"
      );
  }
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, redact(child)])
    );
  }
  return value;
}

function gh(path: string, options?: { accept?: string; paginate?: boolean }): unknown {
  const args = ["api", path];
  if (options?.accept) args.push("-H", `Accept: ${options.accept}`);
  if (options?.paginate) args.push("--paginate", "--slurp");
  const result = spawnSync("gh", args, {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024
  });
  if (result.status !== 0) {
    throw new Error(
      `gh ${args.join(" ")} failed: ${result.stderr.trim()}`
    );
  }
  const value = JSON.parse(result.stdout);
  return options?.paginate ? (value as unknown[][]).flat() : value;
}

function endpoint(kind: string, number: number): string {
  const base = `repos/${repository}`;
  switch (kind) {
    case "issue":
      return `${base}/issues/${number}`;
    case "issueComments":
      return `${base}/issues/${number}/comments?per_page=100`;
    case "events":
      return `${base}/issues/${number}/events?per_page=100`;
    case "timeline":
      return `${base}/issues/${number}/timeline?per_page=100`;
    case "pull":
      return `${base}/pulls/${number}`;
    case "reviewComments":
      return `${base}/pulls/${number}/comments?per_page=100`;
    case "reviews":
      return `${base}/pulls/${number}/reviews?per_page=100`;
    case "commits":
      return `${base}/pulls/${number}/commits?per_page=100`;
    case "files":
      return `${base}/pulls/${number}/files?per_page=100`;
    default:
      throw new Error(`Unknown endpoint kind: ${kind}`);
  }
}

function issueRecord(number: number) {
  return {
    issue: gh(endpoint("issue", number)),
    comments: gh(endpoint("issueComments", number), { paginate: true }),
    events: gh(endpoint("events", number), { paginate: true }),
    timeline: gh(
      endpoint("timeline", number),
      { accept: "application/vnd.github+json", paginate: true }
    )
  };
}

function commitEvidence(sha: string) {
  const base = `repos/${repository}/commits/${sha}`;
  return {
    status: gh(`${base}/status`),
    checkRuns: gh(`${base}/check-runs?per_page=100`, {
      accept: "application/vnd.github+json",
      paginate: true
    })
  };
}

await mkdir(rawDirectory, { recursive: true });

for (const change of manifest.changes) {
  const pull = gh(endpoint("pull", change.number)) as {
    head: { sha: string };
  };
  const record = {
    collectedAt: new Date().toISOString(),
    redactionPolicy,
    repository: manifest.repository,
    set: change.set,
    pullRequest: {
      issue: issueRecord(change.number),
      pull,
      reviewComments: gh(endpoint("reviewComments", change.number), { paginate: true }),
      reviews: gh(endpoint("reviews", change.number), { paginate: true }),
      commits: gh(endpoint("commits", change.number), { paginate: true }),
      files: gh(endpoint("files", change.number), { paginate: true }),
      headEvidence: commitEvidence(pull.head.sha)
    },
    referencedRecords: Object.fromEntries(
      change.references.map((number) => [number, issueRecord(number)])
    )
  };
  const name = `pr-${String(change.number).padStart(4, "0")}.json`;
  await writeFile(
    join(rawDirectory, name),
    `${JSON.stringify(redact(record), null, 2)}\n`
  );
  process.stdout.write(`wrote ${name}\n`);
}
