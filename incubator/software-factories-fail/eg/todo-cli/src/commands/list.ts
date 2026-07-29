import { listTodos } from "../operations/list.ts";
import type { Command } from "./types.ts";

export const runListCommand: Command = async (args, context) => {
  if (args.length > 0) return context.usage();
  for (const todo of listTodos(await context.store.load())) {
    context.stdout(`[${todo.completed ? "x" : " "}] ${todo.id} ${todo.text}`);
  }
  return 0;
};
