import { spawnSync } from "node:child_process";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

type RawRecord = {
  repository: { name: string; url: string };
  set: "discovery" | "validation";
  pullRequest: {
    pull: {
      number: number;
      title: string;
      body: string | null;
      html_url: string;
      merged_at: string;
      merge_commit_sha: string;
      base: { sha: string };
      head: { sha: string };
      additions: number;
      deletions: number;
      changed_files: number;
    };
    issue: {
      comments: unknown[];
      events: unknown[];
      timeline: unknown[];
    };
    reviewComments: unknown[];
    reviews: unknown[];
    commits: unknown[];
    files: Array<{
      filename: string;
      status: string;
      additions: number;
      deletions: number;
      changes: number;
      patch?: string;
      blob_url: string;
    }>;
    headEvidence: {
      status: { state: string; statuses: unknown[] };
      checkRuns: Array<{ check_runs?: unknown[] }>;
    };
  };
  referencedRecords: Record<string, unknown>;
};

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const studyArgument = process.argv.indexOf("--study");
if (studyArgument === -1 || !process.argv[studyArgument + 1]) {
  throw new Error(
    "Usage: bun reconstruct.ts --study studies/name --repository /path/to/repository"
  );
}
const studyRoot = join(root, process.argv[studyArgument + 1]);
const argument = process.argv.indexOf("--repository");
if (argument === -1 || !process.argv[argument + 1]) {
  throw new Error(
    "Usage: bun reconstruct.ts --study studies/name --repository /path/to/repository"
  );
}
const repository = resolve(process.argv[argument + 1]);
const rawDirectory = join(studyRoot, "corpus", "raw", "github");

function git(...args: string[]): string {
  const result = spawnSync("git", ["-C", repository, ...args], {
    encoding: "utf8"
  });
  if (result.status !== 0) {
    throw new Error(
      `git ${args.join(" ")} failed: ${result.stderr.trim()}`
    );
  }
  return result.stdout.trim();
}

function unique(values: string[]): string[] {
  return [...new Set(values)].sort();
}

function isSourceFile(path: string): boolean {
  return /\.(?:[cm]?[jt]sx?|py)$/.test(path);
}

function isTestFile(path: string): boolean {
  return (
    /(^|\/)(?:__tests__|tests?)\//.test(path) ||
    /(?:-test|\.test|\.spec)\.[cm]?[jt]sx?$/.test(path)
  );
}

function patchLines(files: RawRecord["pullRequest"]["files"]): string[] {
  return files.flatMap((file) => file.patch?.split("\n") ?? []);
}

const names = (await readdir(rawDirectory))
  .filter((name) => /^pr-\d+\.json$/.test(name))
  .sort();
const transitions = [];
let repositoryUrl = "";

for (const name of names) {
  const raw = JSON.parse(
    await readFile(join(rawDirectory, name), "utf8")
  ) as RawRecord;
  repositoryUrl = raw.repository.url;
  const { pull, files, headEvidence } = raw.pullRequest;
  const lines = patchLines(files);
  const checkRuns = headEvidence.checkRuns.flatMap((page) => page.check_runs ?? []);
  transitions.push({
    id: `${raw.repository.name}-pr-${pull.number}`,
    set: raw.set,
    source: pull.html_url,
    title: pull.title,
    intentRecord: pull.body ?? "",
    before: {
      commit: pull.base.sha,
      tree: git("rev-parse", `${pull.base.sha}^{tree}`),
      fileCount: git("ls-tree", "-r", "--name-only", pull.base.sha)
        .split("\n")
        .filter(Boolean).length
    },
    after: {
      commit: pull.head.sha,
      tree: git("rev-parse", `${pull.head.sha}^{tree}`),
      fileCount: git("ls-tree", "-r", "--name-only", pull.head.sha)
        .split("\n")
        .filter(Boolean).length
    },
    mergeCommit: pull.merge_commit_sha,
    mergedAt: pull.merged_at,
    size: {
      additions: pull.additions,
      deletions: pull.deletions,
      changedFiles: pull.changed_files
    },
    structure: {
      files: files.map((file) => ({
        path: file.filename,
        status: file.status,
        additions: file.additions,
        deletions: file.deletions,
        blob: file.blob_url
      })),
      modules: unique(
        files
          .filter(
            (file) =>
              isSourceFile(file.filename) &&
              !isTestFile(file.filename) &&
              !/^docs\//.test(file.filename)
          )
          .map((file) => file.filename)
      ),
      tests: unique(
        files
          .filter((file) => isTestFile(file.filename))
          .map((file) => file.filename)
      ),
      documentation: unique(
        files
          .filter((file) => /(^docs\/|README|CHANGES|\.md$|\.rst$)/.test(file.filename))
          .map((file) => file.filename)
      ),
      hunkContexts: unique(
        lines
          .filter((line) => line.startsWith("@@"))
          .map((line) => line.replace(/^@@[^@]*@@\s*/, "").trim())
          .filter(Boolean)
      ),
      importsAdded: unique(
        lines
          .filter((line) => /^\+(from|import) /.test(line))
          .map((line) => line.slice(1))
      ),
      testsAdded: unique(
        lines
          .filter((line) => /^\+\s*(?:def test_|(?:it|test)\s*\()/.test(line))
          .map((line) =>
            line
              .replace(/^\+\s*(?:def\s+)?/, "")
              .replace(/^(?:it|test)\s*\(\s*/, "")
              .split(/[,(]/)[0]
              .replace(/^['"]|['"]$/g, "")
          )
      )
    },
    sourceRecordCounts: {
      issueComments: raw.pullRequest.issue.comments.length,
      timelineEvents: raw.pullRequest.issue.timeline.length,
      events: raw.pullRequest.issue.events.length,
      reviewComments: raw.pullRequest.reviewComments.length,
      reviews: raw.pullRequest.reviews.length,
      commits: raw.pullRequest.commits.length,
      references: Object.keys(raw.referencedRecords).length
    },
    recordedEvidence: {
      combinedCommitStatus: headEvidence.status.state,
      commitStatuses: headEvidence.status.statuses.length,
      checkRuns: checkRuns.length
    }
  });
}

transitions.sort(
  (left, right) => Date.parse(left.mergedAt) - Date.parse(right.mergedAt)
);

const result = {
  schemaVersion: 1,
  repository: repositoryUrl,
  note: "Full trees are identified by Git tree hashes. Structural views are lexical observations, not semantic proof.",
  transitions
};

await writeFile(
  join(studyRoot, "corpus", "reconstructed.json"),
  `${JSON.stringify(result, null, 2)}\n`
);
process.stdout.write(`wrote ${transitions.length} transitions\n`);
