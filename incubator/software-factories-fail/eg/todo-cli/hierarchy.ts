import type { Capsule } from "./contract.ts";

const sharedAssumptions = [
  "One local user invokes commands sequentially.",
  "The persistence medium is available and not externally corrupted.",
];

const sharedExclusions = [
  "Deletion, priorities, dates, and ordering promises.",
  "Multiple users, synchronization, concurrency, and corruption recovery.",
];

function operationBranch(
  name: "add" | "list" | "complete" | "rename",
  statement: string,
  guarantees: string[],
  evidence: string[],
): Capsule[] {
  return [
    {
      id: `operation.${name}`,
      kind: "operation",
      parentId: "capability.manage-todos",
      statement,
      assumptions: sharedAssumptions,
      authority: [`Invoke the ${name} todo operation.`],
      guarantees,
      implementationFreedom: [
        "Command syntax and output are fixed only where the guarantees say so.",
      ],
      evidenceRequired: [`CLI ${name} behavior against isolated persistent state.`],
      exclusions: sharedExclusions,
    },
    {
      id: `module.${name}-flow`,
      kind: "module",
      parentId: `operation.${name}`,
      statement: `Own the ${name} command flow behind one command interface.`,
      assumptions: sharedAssumptions,
      authority: [
        "TodoList owns identity and state transitions.",
        "TodoStore alone owns filesystem effects.",
        "CLI owns parsing and presentation.",
      ],
      guarantees: [
        `The ${name} flow crosses declared interfaces only.`,
        "Filesystem effects remain inside TodoStore.",
      ],
      implementationFreedom: [
        "Files, functions, and algorithms can change behind the declared interfaces.",
      ],
      evidenceRequired: ["Static effect-boundary inspection."],
      exclusions: sharedExclusions,
    },
    {
      id: `implementation.${name}`,
      kind: "implementation",
      parentId: `module.${name}-flow`,
      statement: `Realize the ${name} flow without prescribing private source shape.`,
      assumptions: sharedAssumptions,
      authority: [`Compute and, when required, persist the ${name} result.`],
      guarantees,
      implementationFreedom: [
        "Any implementation that conforms for the declared state space.",
      ],
      evidenceRequired: evidence,
      exclusions: [
        ...sharedExclusions,
        "States outside the declared finite conformance model.",
      ],
    },
    {
      id: `code.${name}`,
      kind: "code",
      parentId: `implementation.${name}`,
      statement: `Bind the ${name} implementation receipt to exact source bytes.`,
      assumptions: [],
      authority: ["Execute as the concrete Bun TypeScript realization."],
      guarantees: ["Every bound source exists and has a recorded SHA-256 digest."],
      implementationFreedom: ["All source changes require new receipts."],
      evidenceRequired: ["Source digest evidence."],
      exclusions: ["Toolchain binary provenance."],
      sourceBindings: [
        "src/domain.ts",
        "src/todo-store.ts",
        "src/cli-app.ts",
        "src/cli.ts",
      ],
    },
  ];
}

export const hierarchy: Capsule[] = [
  {
    id: "product.todo-cli",
    kind: "product",
    statement:
      "A single local user can record tasks, inspect them across CLI invocations, correct task text, and mark exactly one selected task complete.",
    assumptions: sharedAssumptions,
    authority: ["Define the user-visible promise."],
    guarantees: [
      "Every task has a stable identity.",
      "An operation never changes an unrelated task.",
    ],
    implementationFreedom: [
      "Storage format, decomposition, algorithms, and private source syntax.",
    ],
    evidenceRequired: ["All capability receipts are supported."],
    exclusions: sharedExclusions,
  },
  {
    id: "capability.manage-todos",
    kind: "capability",
    parentId: "product.todo-cli",
    statement: "Manage one persistent local todo list.",
    assumptions: sharedAssumptions,
    authority: ["Add, inspect, rename, and complete todos."],
    guarantees: [
      "Add, list, rename, and complete compose without violating stable identity or locality.",
    ],
    implementationFreedom: ["Internal coordination between declared operations."],
    evidenceRequired: ["Supported receipts for add, list, rename, and complete."],
    exclusions: sharedExclusions,
  },
  ...operationBranch(
    "add",
    "Add one nonempty task and return its stable identity.",
    [
      "The new todo is pending and has the prior next identity.",
      "Existing todos remain identical.",
      "The new todo survives a later invocation.",
    ],
    ["Exhaustive bounded transition comparison.", "Persistent CLI execution."],
  ),
  ...operationBranch(
    "list",
    "Inspect all current todos without changing them.",
    [
      "Every current todo is rendered with identity and completion state.",
      "Listing does not change persistent state.",
    ],
    ["Exhaustive bounded observation comparison.", "Persistent CLI execution."],
  ),
  ...operationBranch(
    "complete",
    "Mark exactly one selected todo complete.",
    [
      "The selected existing todo becomes complete.",
      "A missing identity changes nothing.",
      "Every unrelated todo remains identical.",
    ],
    ["Exhaustive bounded transition comparison.", "Persistent CLI execution."],
  ),
  ...operationBranch(
    "rename",
    "Replace the text of exactly one selected todo.",
    [
      "The selected existing todo receives the new nonempty text.",
      "Its identity and completion state remain unchanged.",
      "A missing identity changes nothing.",
      "Every unrelated todo remains identical.",
    ],
    ["Exhaustive bounded transition comparison.", "Persistent CLI execution."],
  ),
];
