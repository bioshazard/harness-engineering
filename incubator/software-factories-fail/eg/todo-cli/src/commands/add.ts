import { addTodo } from "../operations/add.ts";
import type { Command } from "./types.ts";

export const runAddCommand: Command = async (args, context) => {
  const text = args.join(" ");
  if (text.trim().length === 0) return context.usage();
  const result = addTodo(await context.store.load(), text);
  await context.store.save(result.state);
  context.stdout(`Added ${result.todo.id}: ${result.todo.text}`);
  return 0;
};
