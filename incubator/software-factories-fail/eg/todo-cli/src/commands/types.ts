import type { TodoStore } from "../todo-store.ts";

export type CommandContext = {
  store: TodoStore;
  stdout: (line: string) => void;
  stderr: (line: string) => void;
  usage: () => number;
};

export type Command = (
  args: string[],
  context: CommandContext,
) => Promise<number>;
