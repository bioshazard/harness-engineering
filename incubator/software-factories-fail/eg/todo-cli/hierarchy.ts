import type {
  Assurance,
  Capsule,
  EvidenceKind,
  Obligation,
  Policy,
  Projection,
  ProjectionShape,
} from "./contract.ts";

export const policies: Policy[] = [
  {
    id: "policy.local-sequential",
    assumptions: [
      "One local user invokes commands sequentially.",
      "The persistence medium is available and not externally corrupted.",
    ],
    exclusions: [
      "Multiple users, synchronization, concurrency, and corruption recovery.",
    ],
  },
];

const policyRefs = ["policy.local-sequential"];

function obligation(
  id: string,
  annotation: string,
  shape: ProjectionShape,
  artifact: unknown,
  kind: EvidenceKind,
  adapter: string,
  producerId: string,
  minimumAssurance: Assurance,
): Obligation {
  const projection: Projection = { shape, realization: adapter, artifact };
  return {
    id,
    annotation,
    projection,
    requirements: [
      {
        id: `requirement.${id}`,
        kind,
        adapter,
        producerId,
        minimumAssurance,
      },
    ],
  };
}

function approved(id: string, annotation: string, artifact: unknown): Obligation {
  return obligation(
    id,
    annotation,
    "human-approval",
    artifact,
    "approval",
    "authority-lock/v1",
    "authority.contract-owner",
    1,
  );
}

const operationModels = {
  add: {
    transition: "add",
    pre: { text: "trimmed-nonempty" },
    post: {
      newTodo: {
        id: "before.nextId",
        text: "trim(input)",
        completed: false,
      },
      nextId: "before.nextId + 1",
      priorTodos: "unchanged",
      persistence: "survives-next-invocation",
    },
  },
  list: {
    observation: "list",
    post: {
      result: "value-copy(before.todos)",
      state: "unchanged",
      rendering: "completion,id,text",
    },
  },
  complete: {
    transition: "complete",
    pre: { id: "positive-integer" },
    post: {
      found: "iff id exists",
      target: "completed=true",
      unrelatedTodos: "unchanged",
      missing: "state unchanged",
    },
  },
  rename: {
    transition: "rename",
    pre: { id: "positive-integer", text: "trimmed-nonempty" },
    post: {
      found: "iff id exists",
      target: "text=trim(input); id and completed unchanged",
      unrelatedTodos: "unchanged",
      missing: "state unchanged",
    },
  },
} as const;

function operationBranch(
  name: keyof typeof operationModels,
  annotation: string,
): Capsule[] {
  const model = operationModels[name];
  return [
    {
      id: `operation.${name}`,
      kind: "operation",
      dependsOn: [`module.${name}-flow`],
      annotation,
      policyRefs,
      assumptions: [],
      authority: [`Invoke the ${name} todo operation.`],
      guarantees: [
        obligation(
          `operation.${name}.persistent-cli`,
          `The persistent CLI realizes the approved ${name} transition.`,
          "state-transition",
          { interface: "cli", model },
          "integration-test",
          "bun-integration-test/v1",
          "conformance.cli",
          2,
        ),
      ],
      implementationFreedom: [
        "Command syntax and output are fixed only by the executable model.",
      ],
      exclusions: [],
    },
    {
      id: `module.${name}-flow`,
      kind: "module",
      dependsOn: [`implementation.${name}`],
      annotation: `Own the ${name} flow behind one command interface.`,
      policyRefs,
      assumptions: [],
      authority: [
        "Domain operations own transitions.",
        "TodoStore alone owns filesystem effects.",
        "CLI owns parsing and presentation.",
      ],
      guarantees: [
        obligation(
          `module.${name}-flow.effects`,
          "Filesystem effects remain inside TodoStore.",
          "source-graph",
          {
            forbiddenOutside: "src/todo-store.ts",
            patterns: ["node:fs", "Bun.file", "Bun.write"],
          },
          "static-check",
          "typescript-source-scan/v1",
          "conformance.static",
          2,
        ),
      ],
      implementationFreedom: [
        "Files and algorithms can change behind the declared interfaces.",
      ],
      exclusions: [],
    },
    {
      id: `implementation.${name}`,
      kind: "implementation",
      dependsOn: [`code.${name}`],
      annotation: `Realize ${name} for the declared bounded state model.`,
      policyRefs,
      assumptions: [],
      authority: [`Compute the ${name} result.`],
      guarantees: [
        obligation(
          `implementation.${name}.bounded-model`,
          `The ${name} implementation matches its bounded executable model.`,
          "state-transition",
          {
            model,
            stateSpace: { todoCount: [0, 3], completion: "all-bitmasks" },
          },
          "model-check",
          "typescript-finite-enumerator/v1",
          "conformance.model",
          3,
        ),
      ],
      implementationFreedom: [
        "Any implementation conforming over the declared state space.",
      ],
      exclusions: ["States beyond three todos."],
    },
    {
      id: `code.${name}`,
      kind: "code",
      dependsOn: ["code.persistence"],
      annotation: `Bind ${name} to its complete source-file closure.`,
      policyRefs: [],
      assumptions: [],
      authority: ["Execute as the concrete Bun TypeScript realization."],
      guarantees: [
        obligation(
          `code.${name}.bound`,
          "All declared realization files have SHA-256 digests.",
          "source-graph",
          { binding: "whole-files", closure: "recursive-relative-imports" },
          "source-binding",
          "sha256-file-set/v1",
          "conformance.source",
          1,
        ),
      ],
      implementationFreedom: ["Bound source changes require new evidence."],
      exclusions: ["Transitive Bun and operating-system binary provenance."],
      sourceBindings: [
        { path: `src/operations/${name}.ts` },
        { path: `src/commands/${name}.ts` },
        { path: "src/commands/types.ts" },
        { path: "src/model.ts" },
      ],
    },
  ];
}

export const hierarchy: Capsule[] = [
  {
    id: "product.todo-cli",
    kind: "product",
    dependsOn: ["capability.manage-todos"],
    annotation:
      "A local user can add, list, rename, and complete persistent todos.",
    policyRefs,
    assumptions: [],
    authority: ["Define the user-visible outcome and approved coverage boundary."],
    guarantees: [
      approved(
        "product.todo-cli.coverage",
        "A contract owner approves this obligation set as the current product boundary.",
        {
          outcome: "persistent-local-todo-management",
          operations: ["add", "list", "complete", "rename"],
          invariants: ["stable-identity", "operation-locality"],
          completeness: "relative-to-authority-approval",
        },
      ),
    ],
    implementationFreedom: [
      "Storage format, decomposition, algorithms, and private syntax.",
    ],
    exclusions: ["Deletion, priorities, dates, and ordering promises."],
  },
  {
    id: "capability.manage-todos",
    kind: "capability",
    dependsOn: [
      "operation.add",
      "operation.list",
      "operation.complete",
      "operation.rename",
    ],
    annotation: "Manage one persistent local todo list.",
    policyRefs,
    assumptions: [],
    authority: ["Add, inspect, rename, and complete todos."],
    guarantees: [
      approved(
        "capability.manage-todos.coverage",
        "The declared operation set covers the approved capability.",
        {
          dispatch: ["add", "list", "done", "rename"],
          operations: ["add", "list", "complete", "rename"],
        },
      ),
      obligation(
        "capability.manage-todos.dispatch",
        "The runtime dispatch table contains exactly the declared commands.",
        "interface",
        { commands: ["add", "done", "list", "rename"] },
        "source-binding",
        "sha256-file-set/v1",
        "conformance.source",
        1,
      ),
      obligation(
        "capability.manage-todos.lifecycle",
        "The operations compose while preserving identity and locality.",
        "state-machine",
        {
          trace: [
            "add(first)",
            "add(second)",
            "rename(1,renamed)",
            "complete(2)",
            "list",
            "reload",
          ],
          invariants: [
            "identities remain 1 and 2",
            "rename preserves todo 2",
            "complete preserves todo 1",
            "reloaded state equals listed state",
          ],
        },
        "integration-test",
        "bun-lifecycle-test/v1",
        "conformance.cli",
        3,
      ),
    ],
    implementationFreedom: ["Coordination among declared operations."],
    exclusions: [],
    sourceBindings: [
      { path: "src/cli-app.ts" },
      { path: "src/commands/index.ts" },
      { path: "src/cli.ts" },
    ],
  },
  ...operationBranch("add", "Add one nonempty task with a stable identity."),
  ...operationBranch("list", "Inspect current todos without mutation."),
  ...operationBranch("complete", "Complete exactly one selected todo."),
  ...operationBranch("rename", "Rename exactly one selected todo."),
  {
    id: "code.persistence",
    kind: "code",
    dependsOn: [],
    annotation: "Bind the shared persistent state adapter.",
    policyRefs,
    assumptions: [],
    authority: ["Read and atomically replace local todo state."],
    guarantees: [
      obligation(
        "code.persistence.bound",
        "The shared persistence realization has full-file digests.",
        "source-graph",
        { binding: "whole-files", adapter: "TodoStore" },
        "source-binding",
        "sha256-file-set/v1",
        "conformance.source",
        1,
      ),
    ],
    implementationFreedom: ["Persistence internals behind TodoStore."],
    exclusions: ["Crash consistency beyond atomic rename."],
    sourceBindings: [
      { path: "src/todo-store.ts" },
      { path: "src/model.ts" },
    ],
  },
];
