import { join } from "node:path";
import { commands } from "./commands/index.ts";
import { TodoStore } from "./todo-store.ts";

export type CliOptions = {
  statePath?: string;
  stdout?: (line: string) => void;
  stderr?: (line: string) => void;
};

function usage(write: (line: string) => void): number {
  write("Usage: todo add <text> | list | done <id> | rename <id> <text>");
  return 2;
}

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
    usage: () => usage(stderr),
  });
}
