import { join } from "node:path";
import { addTodo, completeTodo, listTodos, renameTodo } from "./domain.ts";
import { TodoStore } from "./todo-store.ts";

export type CliOptions = {
  statePath?: string;
  stdout?: (line: string) => void;
  stderr?: (line: string) => void;
};

type CommandContext = {
  store: TodoStore;
  stdout: (line: string) => void;
  stderr: (line: string) => void;
};

function usage(write: (line: string) => void): number {
  write("Usage: todo add <text> | list | done <id> | rename <id> <text>");
  return 2;
}

export async function runAddCommand(
  args: string[],
  context: CommandContext,
): Promise<number> {
  const text = args.join(" ");
  if (text.trim().length === 0) return usage(context.stderr);
  const result = addTodo(await context.store.load(), text);
  await context.store.save(result.state);
  context.stdout(`Added ${result.todo.id}: ${result.todo.text}`);
  return 0;
}

export async function runListCommand(
  args: string[],
  context: CommandContext,
): Promise<number> {
  if (args.length > 0) return usage(context.stderr);
  for (const todo of listTodos(await context.store.load())) {
    context.stdout(`[${todo.completed ? "x" : " "}] ${todo.id} ${todo.text}`);
  }
  return 0;
}

export async function runCompleteCommand(
  args: string[],
  context: CommandContext,
): Promise<number> {
  if (args.length !== 1 || !/^[1-9]\d*$/.test(args[0] ?? "")) {
    return usage(context.stderr);
  }
  const id = Number(args[0]);
  const result = completeTodo(await context.store.load(), id);
  if (!result.found) {
    context.stderr(`Todo ${id} not found`);
    return 1;
  }
  if (result.changed) await context.store.save(result.state);
  context.stdout(
    result.changed ? `Completed ${id}` : `Todo ${id} already complete`,
  );
  return 0;
}

export async function runRenameCommand(
  args: string[],
  context: CommandContext,
): Promise<number> {
  const [rawId, ...textParts] = args;
  const text = textParts.join(" ").trim();
  if (!/^[1-9]\d*$/.test(rawId ?? "") || text.length === 0) {
    return usage(context.stderr);
  }
  const id = Number(rawId);
  const result = renameTodo(await context.store.load(), id, text);
  if (!result.found) {
    context.stderr(`Todo ${id} not found`);
    return 1;
  }
  if (result.changed) await context.store.save(result.state);
  context.stdout(`Renamed ${id}: ${text}`);
  return 0;
}

const commands: Record<
  string,
  (args: string[], context: CommandContext) => Promise<number>
> = {
  add: runAddCommand,
  done: runCompleteCommand,
  list: runListCommand,
  rename: runRenameCommand,
};

export async function runCli(
  args: string[],
  options: CliOptions = {},
): Promise<number> {
  const [command, ...rest] = args;
  const handler = command ? commands[command] : undefined;
  const stderr = options.stderr ?? console.error;
  if (!handler) return usage(stderr);
  const statePath =
    options.statePath ??
    process.env.TODO_FILE ??
    join(process.cwd(), ".todos.json");
  return handler(rest, {
    store: new TodoStore(statePath),
    stdout: options.stdout ?? console.log,
    stderr,
  });
}
