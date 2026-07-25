import { join } from "node:path";
import { addTodo, completeTodo, listTodos } from "./domain.ts";
import { TodoStore } from "./todo-store.ts";

export type CliOptions = {
  statePath?: string;
  stdout?: (line: string) => void;
  stderr?: (line: string) => void;
};

function usage(write: (line: string) => void): number {
  write("Usage: todo add <text> | list | done <id>");
  return 2;
}

export async function runCli(
  args: string[],
  options: CliOptions = {},
): Promise<number> {
  const stdout = options.stdout ?? console.log;
  const stderr = options.stderr ?? console.error;
  const statePath =
    options.statePath ??
    process.env.TODO_FILE ??
    join(process.cwd(), ".todos.json");
  const store = new TodoStore(statePath);
  const [command, ...rest] = args;

  if (command === "add") {
    const text = rest.join(" ");
    if (text.trim().length === 0) return usage(stderr);
    const result = addTodo(await store.load(), text);
    await store.save(result.state);
    stdout(`Added ${result.todo.id}: ${result.todo.text}`);
    return 0;
  }

  if (command === "list") {
    if (rest.length > 0) return usage(stderr);
    for (const todo of listTodos(await store.load())) {
      stdout(`[${todo.completed ? "x" : " "}] ${todo.id} ${todo.text}`);
    }
    return 0;
  }

  if (command === "done") {
    if (rest.length !== 1 || !/^[1-9]\d*$/.test(rest[0] ?? "")) {
      return usage(stderr);
    }
    const id = Number(rest[0]);
    const result = completeTodo(await store.load(), id);
    if (!result.found) {
      stderr(`Todo ${id} not found`);
      return 1;
    }
    if (result.changed) await store.save(result.state);
    stdout(result.changed ? `Completed ${id}` : `Todo ${id} already complete`);
    return 0;
  }

  return usage(stderr);
}
