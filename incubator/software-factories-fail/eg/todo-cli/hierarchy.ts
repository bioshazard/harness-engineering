import type { Capsule, Obligation, Policy, SourceBinding } from "./contract.ts";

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

type GuaranteeInput = [suffix: string, statement: string];

function obligations(prefix: string, input: GuaranteeInput[]): Obligation[] {
  return input.map(([suffix, statement]) => ({
    id: `${prefix}.${suffix}`,
    statement,
  }));
}

function sourceBindings(name: string): SourceBinding[] {
  const domainSymbols = {
    add: "addTodo",
    list: "listTodos",
    complete: "completeTodo",
    rename: "renameTodo",
  } as const;
  const commandSymbols = {
    add: "runAddCommand",
    list: "runListCommand",
    complete: "runCompleteCommand",
    rename: "runRenameCommand",
  } as const;
  const operation = name as keyof typeof domainSymbols;
  return [
    { path: "src/domain.ts", symbol: domainSymbols[operation] },
    { path: "src/cli-app.ts", symbol: commandSymbols[operation] },
    { path: "src/todo-store.ts", symbol: "TodoStore" },
  ];
}

function operationBranch(
  name: "add" | "list" | "complete" | "rename",
  statement: string,
  guarantees: GuaranteeInput[],
  evidence: string[],
): Capsule[] {
  const operationGuarantees = obligations(`operation.${name}`, guarantees);
  const implementationGuarantees = obligations(
    `implementation.${name}`,
    guarantees,
  );
  return [
    {
      id: `operation.${name}`,
      kind: "operation",
      parentId: "capability.manage-todos",
      statement,
      policyRefs,
      assumptions: [],
      authority: [`Invoke the ${name} todo operation.`],
      guarantees: operationGuarantees,
      dischargesParent: [`capability.manage-todos.${name}`],
      implementationFreedom: [
        "Command syntax and output are fixed only where the guarantees say so.",
      ],
      evidenceRequired: [`CLI ${name} behavior against isolated persistent state.`],
      exclusions: [],
    },
    {
      id: `module.${name}-flow`,
      kind: "module",
      parentId: `operation.${name}`,
      statement: `Own the ${name} command flow behind one command interface.`,
      policyRefs,
      assumptions: [],
      authority: [
        "TodoList owns identity and state transitions.",
        "TodoStore alone owns filesystem effects.",
        "CLI owns parsing and presentation.",
      ],
      guarantees: obligations(`module.${name}-flow`, [
        ["interfaces", `The ${name} flow crosses declared interfaces only.`],
        ["effects", "Filesystem effects remain inside TodoStore."],
      ]),
      dischargesParent: operationGuarantees.map((item) => item.id),
      implementationFreedom: [
        "Files, functions, and algorithms can change behind the declared interfaces.",
      ],
      evidenceRequired: ["Static effect-boundary inspection."],
      exclusions: [],
    },
    {
      id: `implementation.${name}`,
      kind: "implementation",
      parentId: `module.${name}-flow`,
      statement: `Realize the ${name} flow without prescribing private source shape.`,
      policyRefs,
      assumptions: [],
      authority: [`Compute and, when required, persist the ${name} result.`],
      guarantees: implementationGuarantees,
      dischargesParent: [],
      implementationFreedom: [
        "Any implementation that conforms for the declared state space.",
      ],
      evidenceRequired: evidence,
      exclusions: ["States outside the declared finite conformance model."],
    },
    {
      id: `code.${name}`,
      kind: "code",
      parentId: `implementation.${name}`,
      statement: `Bind the ${name} implementation receipt to exact realization symbols.`,
      policyRefs: [],
      assumptions: [],
      authority: ["Execute as the concrete Bun TypeScript realization."],
      guarantees: obligations(`code.${name}`, [
        ["bound", "Every bound source symbol has a recorded SHA-256 digest."],
      ]),
      dischargesParent: [],
      implementationFreedom: ["Bound source changes require new receipts."],
      evidenceRequired: ["Symbol-level source digest evidence."],
      exclusions: ["Toolchain binary provenance."],
      sourceBindings: sourceBindings(name),
    },
  ];
}

export const hierarchy: Capsule[] = [
  {
    id: "product.todo-cli",
    kind: "product",
    statement:
      "A single local user can record tasks, inspect them across CLI invocations, correct task text, and mark exactly one selected task complete.",
    policyRefs,
    assumptions: [],
    authority: ["Define the user-visible promise."],
    guarantees: obligations("product.todo-cli", [
      ["stable-identity", "Every task has a stable identity."],
      ["locality", "An operation never changes an unrelated task."],
    ]),
    dischargesParent: [],
    implementationFreedom: [
      "Storage format, decomposition, algorithms, and private source syntax.",
    ],
    evidenceRequired: ["All capability obligations are discharged."],
    exclusions: ["Deletion, priorities, dates, and ordering promises."],
  },
  {
    id: "capability.manage-todos",
    kind: "capability",
    parentId: "product.todo-cli",
    statement: "Manage one persistent local todo list.",
    policyRefs,
    assumptions: [],
    authority: ["Add, inspect, rename, and complete todos."],
    guarantees: obligations("capability.manage-todos", [
      ["dispatch", "The CLI dispatches only declared operations."],
      ["add", "Add preserves stable identity and locality."],
      ["list", "List preserves stable identity and locality."],
      ["complete", "Complete preserves stable identity and locality."],
      ["rename", "Rename preserves stable identity and locality."],
    ]),
    dischargesParent: [
      "product.todo-cli.stable-identity",
      "product.todo-cli.locality",
    ],
    implementationFreedom: ["Internal coordination between declared operations."],
    evidenceRequired: [
      "Supported dispatch evidence and receipts for every declared operation.",
    ],
    exclusions: [],
    sourceBindings: [
      { path: "src/cli-app.ts", symbol: "runCli" },
      { path: "src/cli.ts" },
    ],
  },
  ...operationBranch(
    "add",
    "Add one nonempty task and return its stable identity.",
    [
      ["pending-identity", "The new todo is pending and has the prior next identity."],
      ["locality", "Existing todos remain identical."],
      ["persistence", "The new todo survives a later invocation."],
    ],
    ["Exhaustive bounded transition comparison.", "Persistent CLI execution."],
  ),
  ...operationBranch(
    "list",
    "Inspect all current todos without changing them.",
    [
      ["render", "Every current todo is rendered with identity and completion state."],
      ["no-change", "Listing does not change persistent state."],
    ],
    ["Exhaustive bounded observation comparison.", "Persistent CLI execution."],
  ),
  ...operationBranch(
    "complete",
    "Mark exactly one selected todo complete.",
    [
      ["target", "The selected existing todo becomes complete."],
      ["missing", "A missing identity changes nothing."],
      ["locality", "Every unrelated todo remains identical."],
    ],
    ["Exhaustive bounded transition comparison.", "Persistent CLI execution."],
  ),
  ...operationBranch(
    "rename",
    "Replace the text of exactly one selected todo.",
    [
      ["target", "The selected existing todo receives the new nonempty text."],
      ["identity-status", "Its identity and completion state remain unchanged."],
      ["missing", "A missing identity changes nothing."],
      ["locality", "Every unrelated todo remains identical."],
    ],
    ["Exhaustive bounded transition comparison.", "Persistent CLI execution."],
  ),
];
