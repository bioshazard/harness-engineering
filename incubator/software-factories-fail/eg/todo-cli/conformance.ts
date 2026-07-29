import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { createHash } from "node:crypto";
import {
  hash,
  obligationProjectionHash,
  type AuthorityLock,
  type Capsule,
  type Evidence,
  type ObservedEffect,
  type Policy,
  type VerificationContext,
} from "./contract.ts";
import { hierarchy, policies } from "./hierarchy.ts";
import {
  type CompleteResult,
  type RenameResult,
  type TodoState,
} from "./src/model.ts";
import { addTodo } from "./src/operations/add.ts";
import { completeTodo } from "./src/operations/complete.ts";
import { listTodos } from "./src/operations/list.ts";
import { renameTodo } from "./src/operations/rename.ts";
import { runCli } from "./src/cli-app.ts";
import { TodoStore } from "./src/todo-store.ts";

type CompleteCandidate = (state: TodoState, id: number) => CompleteResult;
type RenameCandidate = (
  state: TodoState,
  id: number,
  input: string,
) => RenameResult;
type CheckResult = Pick<Evidence, "id" | "status" | "summary" | "details">;

function clone<T>(value: T): T {
  return structuredClone(value);
}

function boundedStates(): TodoState[] {
  const states: TodoState[] = [];
  for (let count = 0; count <= 3; count += 1) {
    const variants = 2 ** count;
    for (let mask = 0; mask < variants; mask += 1) {
      states.push({
        nextId: count + 1,
        todos: Array.from({ length: count }, (_, index) => ({
          id: index + 1,
          text: `task-${index + 1}`,
          completed: (mask & (1 << index)) !== 0,
        })),
      });
    }
  }
  return states;
}

function supported(
  id: string,
  summary: string,
  details?: unknown,
): CheckResult {
  return { id, status: "supported", summary, details };
}

function violated(
  id: string,
  summary: string,
  details: unknown,
): CheckResult {
  return { id, status: "violated", summary, details };
}

export function checkAdd(): CheckResult {
  for (const state of boundedStates()) {
    const before = clone(state);
    const result = addTodo(state, " new task ");
    const expected = {
      id: before.nextId,
      text: "new task",
      completed: false,
    };
    if (
      JSON.stringify(result.todo) !== JSON.stringify(expected) ||
      result.state.nextId !== before.nextId + 1 ||
      JSON.stringify(result.state.todos.slice(0, -1)) !==
        JSON.stringify(before.todos)
    ) {
      return violated("finite-add", "Add contract failed.", {
        before,
        result,
      });
    }
  }
  return supported(
    "finite-add",
    "Add preserves every prior todo in all 15 bounded states.",
  );
}

export function checkList(): CheckResult {
  for (const state of boundedStates()) {
    const before = clone(state);
    const observed = listTodos(state);
    if (
      JSON.stringify(observed) !== JSON.stringify(before.todos) ||
      JSON.stringify(state) !== JSON.stringify(before)
    ) {
      return violated("finite-list", "List contract failed.", {
        before,
        after: state,
        observed,
      });
    }
  }
  return supported(
    "finite-list",
    "List observes without mutation in all 15 bounded states.",
  );
}

export function checkComplete(
  candidate: CompleteCandidate = completeTodo,
): CheckResult {
  for (const state of boundedStates()) {
    const targets = [...state.todos.map((todo) => todo.id), state.nextId + 10];
    for (const id of targets) {
      const before = clone(state);
      const result = candidate(state, id);
      const target = before.todos.find((todo) => todo.id === id);
      const expected = target
        ? {
            state: {
              nextId: before.nextId,
              todos: before.todos.map((todo) =>
                todo.id === id ? { ...todo, completed: true } : todo,
              ),
            },
            found: true,
            changed: !target.completed,
          }
        : { state: before, found: false, changed: false };
      if (JSON.stringify(result) !== JSON.stringify(expected)) {
        return violated(
          "finite-complete",
          "Complete changed the wrong bounded state.",
          { before, id, expected, actual: result },
        );
      }
    }
  }
  return supported(
    "finite-complete",
    "Complete matches the contract for all 49 bounded state-target pairs.",
  );
}

export function checkRename(
  candidate: RenameCandidate = renameTodo,
): CheckResult {
  for (const state of boundedStates()) {
    const targets = [...state.todos.map((todo) => todo.id), state.nextId + 10];
    for (const id of targets) {
      const before = clone(state);
      const result = candidate(state, id, " renamed task ");
      const target = before.todos.find((todo) => todo.id === id);
      const expected = target
        ? {
            state: {
              nextId: before.nextId,
              todos: before.todos.map((todo) =>
                todo.id === id ? { ...todo, text: "renamed task" } : todo,
              ),
            },
            found: true,
            changed: true,
          }
        : { state: before, found: false, changed: false };
      if (JSON.stringify(result) !== JSON.stringify(expected)) {
        return violated(
          "finite-rename",
          "Rename changed identity, completion, or an unrelated todo.",
          { before, id, expected, actual: result },
        );
      }
    }
  }
  return supported(
    "finite-rename",
    "Rename matches the contract for all 49 bounded state-target pairs.",
  );
}

async function withStatePath<T>(
  callback: (path: string) => Promise<T>,
): Promise<T> {
  const directory = await mkdtemp(join(tmpdir(), "todo-contract-"));
  try {
    return await callback(join(directory, "todos.json"));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

export async function checkCliAdd(): Promise<CheckResult> {
  return withStatePath(async (statePath) => {
    const output: string[] = [];
    const exitCode = await runCli(["add", "buy", "milk"], {
      statePath,
      stdout: (line) => output.push(line),
    });
    const state = await new TodoStore(statePath).load();
    return exitCode === 0 &&
      output.join("\n") === "Added 1: buy milk" &&
      state.todos[0]?.text === "buy milk"
      ? supported("cli-add", "Add persists one stable todo across invocations.")
      : violated("cli-add", "Persistent add behavior failed.", {
          exitCode,
          output,
          state,
        });
  });
}

export async function checkCliList(): Promise<CheckResult> {
  return withStatePath(async (statePath) => {
    const store = new TodoStore(statePath);
    const state: TodoState = {
      nextId: 3,
      todos: [
        { id: 1, text: "first", completed: false },
        { id: 2, text: "second", completed: true },
      ],
    };
    await store.save(state);
    const output: string[] = [];
    const exitCode = await runCli(["list"], {
      statePath,
      stdout: (line) => output.push(line),
    });
    const after = await store.load();
    return exitCode === 0 &&
      output.join("\n") === "[ ] 1 first\n[x] 2 second" &&
      JSON.stringify(after) === JSON.stringify(state)
      ? supported("cli-list", "List renders identity and status without writes.")
      : violated("cli-list", "Persistent list behavior failed.", {
          exitCode,
          output,
          before: state,
          after,
        });
  });
}

export async function checkCliComplete(): Promise<CheckResult> {
  return withStatePath(async (statePath) => {
    const store = new TodoStore(statePath);
    const state: TodoState = {
      nextId: 3,
      todos: [
        { id: 1, text: "first", completed: false },
        { id: 2, text: "second", completed: false },
      ],
    };
    await store.save(state);
    const output: string[] = [];
    const exitCode = await runCli(["done", "1"], {
      statePath,
      stdout: (line) => output.push(line),
    });
    const after = await store.load();
    return exitCode === 0 &&
      output.join("\n") === "Completed 1" &&
      after.todos[0]?.completed === true &&
      JSON.stringify(after.todos[1]) === JSON.stringify(state.todos[1])
      ? supported(
          "cli-complete",
          "Complete persists the target and preserves its sibling.",
        )
      : violated("cli-complete", "Persistent complete behavior failed.", {
          exitCode,
          output,
          before: state,
          after,
        });
  });
}

export async function checkCliRename(): Promise<CheckResult> {
  return withStatePath(async (statePath) => {
    const store = new TodoStore(statePath);
    const state: TodoState = {
      nextId: 3,
      todos: [
        { id: 1, text: "first", completed: true },
        { id: 2, text: "second", completed: false },
      ],
    };
    await store.save(state);
    const output: string[] = [];
    const exitCode = await runCli(["rename", "1", "renamed", "first"], {
      statePath,
      stdout: (line) => output.push(line),
    });
    const after = await store.load();
    return exitCode === 0 &&
      output.join("\n") === "Renamed 1: renamed first" &&
      after.todos[0]?.id === 1 &&
      after.todos[0]?.completed === true &&
      after.todos[0]?.text === "renamed first" &&
      JSON.stringify(after.todos[1]) === JSON.stringify(state.todos[1])
      ? supported(
          "cli-rename",
          "Rename persists text while preserving identity, status, and sibling.",
        )
      : violated("cli-rename", "Persistent rename behavior failed.", {
          exitCode,
          output,
          before: state,
          after,
        });
  });
}

export async function checkCliLifecycle(): Promise<CheckResult> {
  return withStatePath(async (statePath) => {
    const output: string[] = [];
    const errors: string[] = [];
    const invoke = (args: string[]) =>
      runCli(args, {
        statePath,
        stdout: (line) => output.push(line),
        stderr: (line) => errors.push(line),
      });
    const exitCodes = [
      await invoke(["add", "first"]),
      await invoke(["add", "second"]),
      await invoke(["rename", "1", "renamed"]),
      await invoke(["done", "2"]),
      await invoke(["list"]),
    ];
    const state = await new TodoStore(statePath).load();
    const expected: TodoState = {
      nextId: 3,
      todos: [
        { id: 1, text: "renamed", completed: false },
        { id: 2, text: "second", completed: true },
      ],
    };
    return exitCodes.every((code) => code === 0) &&
      errors.length === 0 &&
      JSON.stringify(state) === JSON.stringify(expected) &&
      output.slice(-2).join("\n") ===
        "[ ] 1 renamed\n[x] 2 second"
      ? supported(
          "cli-lifecycle",
          "Add, rename, complete, list, and reload compose with stable locality.",
        )
      : violated("cli-lifecycle", "Composed todo lifecycle failed.", {
          exitCodes,
          errors,
          output,
          state,
          expected,
        });
  });
}

export async function checkEffectBoundary(
  root: string,
): Promise<CheckResult> {
  const src = join(root, "src");
  const files = (await readdir(src, { recursive: true }))
    .filter((file) => file.endsWith(".ts"))
    .sort();
  const violations: string[] = [];
  for (const file of files) {
    const source = await readFile(join(src, file), "utf8");
    if (
      file !== "todo-store.ts" &&
      /(node:fs|Bun\.file|Bun\.write)/.test(source)
    ) {
      violations.push(file);
    }
  }
  return violations.length === 0
    ? supported(
        "effect-boundary",
        "Only TodoStore possesses filesystem capabilities.",
      )
    : violated(
        "effect-boundary",
        "Filesystem authority escaped TodoStore.",
        violations,
      );
}

async function sourceEvidence(
  root: string,
  capsule: Capsule,
): Promise<CheckResult> {
  const digests = await sourceDigests(root, capsule);
  return supported(
    `source-${capsule.id}`,
    `${Object.keys(digests).length} source-closure files bound by SHA-256.`,
    digests,
  );
}

export async function loadAuthority(root: string): Promise<AuthorityLock> {
  return JSON.parse(
    await readFile(join(root, "authority-lock.json"), "utf8"),
  ) as AuthorityLock;
}

export async function verificationContext(
  root: string,
  authority?: AuthorityLock,
): Promise<VerificationContext> {
  const resolvedAuthority = authority ?? (await loadAuthority(root));
  const observedSubjects: Record<string, string> = {};
  for (const capsule of hierarchy.filter((item) => item.sourceBindings?.length)) {
    const subjectHash = await sourceSubjectHash(root, capsule);
    for (const obligation of capsule.guarantees) {
      for (const requirement of obligation.requirements) {
        if (requirement.kind === "source-binding") {
          observedSubjects[requirement.id] = subjectHash;
        }
      }
    }
  }
  return {
    authority: resolvedAuthority,
    observedVerifierHash: createHash("sha256")
      .update(await readFile(join(root, "contract.ts")))
      .digest("hex"),
    observedSubjects,
    observedEnvironmentHash: hash({
      runtime: "bun",
      runtimeMajor:
        (process.versions as Record<string, string | undefined>).bun?.split(
          ".",
        )[0] ?? "unknown",
    }),
    observedEffects: await observeEffects(root),
  };
}

async function observeEffects(root: string): Promise<ObservedEffect[]> {
  const effects = new Set<ObservedEffect>();
  const src = join(root, "src");
  for (const file of await readdir(src, { recursive: true })) {
    if (!file.endsWith(".ts")) continue;
    const source = await readFile(join(src, file), "utf8");
    if (/node:fs|Bun\.file|Bun\.write/.test(source)) {
      effects.add("local-filesystem");
    }
    if (/node:(?:http|https|net|tls)|\bfetch\s*\(/.test(source)) {
      effects.add("network");
    }
  }
  return [...effects].sort();
}

async function sourceSubjectHash(
  root: string,
  capsule: Capsule,
): Promise<string> {
  return hash(await sourceDigests(root, capsule));
}

async function sourceDigests(
  root: string,
  capsule: Capsule,
): Promise<Record<string, string>> {
  const digests: Record<string, string> = {};
  const pending = (capsule.sourceBindings ?? []).map((item) => item.path);
  while (pending.length > 0) {
    const path = pending.pop();
    if (!path || digests[path]) continue;
    const absolutePath = join(root, path);
    const source = await readFile(absolutePath, "utf8");
    digests[path] = createHash("sha256").update(source).digest("hex");
    for (const match of source.matchAll(
      /(?:from\s+|import\s*)["'](\.[^"']+)["']/g,
    )) {
      const specifier = match[1];
      if (!specifier) continue;
      const imported = join(dirname(absolutePath), specifier);
      const withExtension = imported.endsWith(".ts")
        ? imported
        : `${imported}.ts`;
      pending.push(relative(root, withExtension));
    }
  }
  return Object.fromEntries(
    Object.entries(digests).sort(([left], [right]) =>
      left.localeCompare(right),
    ),
  );
}

function bindEvidence(
  capsule: Capsule,
  obligationId: string,
  result: CheckResult,
  producerHash: string,
  subjectHash: string = producerHash,
): Evidence {
  const obligation = capsule.guarantees.find((item) => item.id === obligationId);
  if (!obligation) throw new Error(`Unknown obligation ${obligationId}`);
  const requirement = obligation.requirements[0];
  if (!requirement) throw new Error(`No requirement for ${obligationId}`);
  return {
    ...result,
    requirementId: requirement.id,
    obligationId,
    projectionHash: obligationProjectionHash(obligation),
    kind: requirement.kind,
    adapter: requirement.adapter,
    assurance: requirement.minimumAssurance,
    producerId: requirement.producerId,
    producerHash,
    subjectHash,
  };
}

export async function collectEvidence(
  root: string,
  authority?: AuthorityLock,
  capsules: Capsule[] = hierarchy,
  _policySet: Policy[] = policies,
): Promise<Map<string, Evidence[]>> {
  const resolvedAuthority = authority ?? (await loadAuthority(root));
  const producerSourceHash = createHash("sha256")
    .update(await readFile(join(root, "conformance.ts")))
    .digest("hex");
  const byId = new Map(capsules.map((capsule) => [capsule.id, capsule]));
  const evidence = new Map<string, Evidence[]>();
  const add = (
    capsuleId: string,
    obligationId: string,
    result: CheckResult,
    subjectHash?: string,
  ) => {
    const capsule = byId.get(capsuleId);
    if (!capsule) throw new Error(`Unknown capsule ${capsuleId}`);
    const producerId =
      capsule.guarantees
        .find((item) => item.id === obligationId)
        ?.requirements[0]?.producerId ?? "";
    const producerHash =
      producerId === "authority.contract-owner"
        ? resolvedAuthority.trustedProducers[producerId] ?? ""
        : producerSourceHash;
    evidence.set(capsuleId, [
      ...(evidence.get(capsuleId) ?? []),
      bindEvidence(capsule, obligationId, result, producerHash, subjectHash),
    ]);
  };

  for (const capsule of capsules) {
    for (const guarantee of capsule.guarantees) {
      if (guarantee.requirements[0]?.kind === "approval") {
        add(
          capsule.id,
          guarantee.id,
          supported(
            `approval-${guarantee.id}`,
            `Approved by ${resolvedAuthority.approvedBy} in the authority lock.`,
          ),
        );
      }
    }
  }

  const modelChecks = {
    add: checkAdd(),
    list: checkList(),
    complete: checkComplete(),
    rename: checkRename(),
  };
  const cliChecks = {
    add: await checkCliAdd(),
    list: await checkCliList(),
    complete: await checkCliComplete(),
    rename: await checkCliRename(),
  };
  add(
    "capability.manage-todos",
    "capability.manage-todos.lifecycle",
    await checkCliLifecycle(),
  );
  const effectBoundary = await checkEffectBoundary(root);
  for (const name of ["add", "list", "complete", "rename"] as const) {
    add(
      `implementation.${name}`,
      `implementation.${name}.bounded-model`,
      modelChecks[name],
    );
    add(
      `operation.${name}`,
      `operation.${name}.persistent-cli`,
      cliChecks[name],
    );
    add(
      `module.${name}-flow`,
      `module.${name}-flow.effects`,
      effectBoundary,
    );
  }
  for (const capsule of capsules.filter((item) => item.sourceBindings?.length)) {
    for (const obligation of capsule.guarantees.filter(
      (item) => item.requirements[0]?.kind === "source-binding",
    )) {
      add(
        capsule.id,
        obligation.id,
        await sourceEvidence(root, capsule),
        await sourceSubjectHash(root, capsule),
      );
    }
  }
  return evidence;
}
