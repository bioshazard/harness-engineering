import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import {
  capsuleContractHash,
  hash,
  type Capsule,
  type Evidence,
  type Policy,
} from "./contract.ts";
import { hierarchy, policies } from "./hierarchy.ts";
import {
  addTodo,
  completeTodo,
  listTodos,
  renameTodo,
  type CompleteResult,
  type RenameResult,
  type TodoState,
} from "./src/domain.ts";
import {
  runAddCommand,
  runCli,
  runCompleteCommand,
  runListCommand,
  runRenameCommand,
} from "./src/cli-app.ts";
import { TodoStore } from "./src/todo-store.ts";

type CompleteCandidate = (state: TodoState, id: number) => CompleteResult;
type RenameCandidate = (
  state: TodoState,
  id: number,
  input: string,
) => RenameResult;
type UnboundEvidence = Omit<
  Evidence,
  "contractHash" | "producerHash" | "producerIdentity" | "discharges"
>;

export type CollectEvidenceOptions = {
  symbolOverrides?: Record<string, string>;
};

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
): UnboundEvidence {
  return { id, status: "supported", summary, details };
}

function violated(
  id: string,
  summary: string,
  details: unknown,
): UnboundEvidence {
  return { id, status: "violated", summary, details };
}

export function checkAdd(): UnboundEvidence {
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

export function checkList(): UnboundEvidence {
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
): UnboundEvidence {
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
): UnboundEvidence {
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

export async function checkCliAdd(): Promise<UnboundEvidence> {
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

export async function checkCliList(): Promise<UnboundEvidence> {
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

export async function checkCliComplete(): Promise<UnboundEvidence> {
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

export async function checkCliRename(): Promise<UnboundEvidence> {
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

export async function checkEffectBoundary(
  root: string,
): Promise<UnboundEvidence> {
  const src = join(root, "src");
  const files = (await readdir(src))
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
  overrides: Record<string, string>,
): Promise<UnboundEvidence> {
  const bindings = capsule.sourceBindings ?? [];
  const digests: Record<string, string> = {};
  const symbols: Record<string, string> = {
    "src/cli-app.ts#runAddCommand": runAddCommand.toString(),
    "src/cli-app.ts#runCli": runCli.toString(),
    "src/cli-app.ts#runCompleteCommand": runCompleteCommand.toString(),
    "src/cli-app.ts#runListCommand": runListCommand.toString(),
    "src/cli-app.ts#runRenameCommand": runRenameCommand.toString(),
    "src/domain.ts#addTodo": addTodo.toString(),
    "src/domain.ts#completeTodo": completeTodo.toString(),
    "src/domain.ts#listTodos": listTodos.toString(),
    "src/domain.ts#renameTodo": renameTodo.toString(),
    "src/todo-store.ts#TodoStore": TodoStore.toString(),
    ...overrides,
  };
  for (const binding of bindings) {
    const identity = binding.symbol
      ? `${binding.path}#${binding.symbol}`
      : binding.path;
    if (binding.symbol) {
      const source = symbols[identity];
      if (!source) throw new Error(`Missing source symbol ${identity}`);
      digests[identity] = createHash("sha256").update(source).digest("hex");
    } else {
      digests[identity] = createHash("sha256")
        .update(await readFile(join(root, binding.path)))
        .digest("hex");
    }
  }
  return supported(
    `source-${capsule.id}`,
    `${bindings.length} source files bound by SHA-256.`,
    digests,
  );
}

function evidenceProducerHash(id: string): string {
  const producers: Record<string, unknown[]> = {
    "finite-add": [checkAdd, boundedStates, clone, supported, violated],
    "finite-list": [checkList, boundedStates, clone, supported, violated],
    "finite-complete": [checkComplete, boundedStates, clone, supported, violated],
    "finite-rename": [checkRename, boundedStates, clone, supported, violated],
    "cli-add": [checkCliAdd, withStatePath, supported, violated],
    "cli-list": [checkCliList, withStatePath, supported, violated],
    "cli-complete": [checkCliComplete, withStatePath, supported, violated],
    "cli-rename": [checkCliRename, withStatePath, supported, violated],
    "effect-boundary": [checkEffectBoundary, supported, violated],
  };
  const selected = id.startsWith("source-")
    ? [sourceEvidence]
    : producers[id];
  if (!selected) throw new Error(`No producer registered for ${id}`);
  return hash(selected.map((producer) => String(producer)));
}

export async function collectEvidence(
  root: string,
  capsules: Capsule[] = hierarchy,
  policySet: Policy[] = policies,
  options: CollectEvidenceOptions = {},
): Promise<Map<string, Evidence[]>> {
  const effectBoundary = await checkEffectBoundary(root);
  const unbound = new Map<string, UnboundEvidence[]>([
    ["implementation.add", [checkAdd()]],
    ["implementation.list", [checkList()]],
    ["implementation.complete", [checkComplete()]],
    ["implementation.rename", [checkRename()]],
    ["operation.add", [await checkCliAdd()]],
    ["operation.list", [await checkCliList()]],
    ["operation.complete", [await checkCliComplete()]],
    ["operation.rename", [await checkCliRename()]],
    ["module.add-flow", [effectBoundary]],
    ["module.list-flow", [effectBoundary]],
    ["module.complete-flow", [effectBoundary]],
    ["module.rename-flow", [effectBoundary]],
  ]);
  for (const capsule of capsules.filter(
    (item) => (item.sourceBindings?.length ?? 0) > 0,
  )) {
    const existing = unbound.get(capsule.id) ?? [];
    unbound.set(capsule.id, [
      ...existing,
      await sourceEvidence(root, capsule, options.symbolOverrides ?? {}),
    ]);
  }
  return new Map(
    [...unbound].map(([capsuleId, items]) => {
      const capsule = capsules.find((candidate) => candidate.id === capsuleId);
      if (!capsule) throw new Error(`Evidence targets unknown ${capsuleId}`);
      return [
        capsuleId,
        items.map((item) => ({
          ...item,
          discharges:
            capsule.id === "capability.manage-todos"
              ? ["capability.manage-todos.dispatch"]
              : capsule.guarantees.map((guarantee) => guarantee.id),
          contractHash: capsuleContractHash(capsule, policySet),
          producerIdentity: `bun@${
            (process.versions as Record<string, string | undefined>).bun ??
            "unknown"
          }`,
          producerHash: evidenceProducerHash(item.id),
        })),
      ];
    }),
  );
}
