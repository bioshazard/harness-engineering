import { completeTodo } from "../operations/complete.ts";
import type { Command } from "./types.ts";

export const runCompleteCommand: Command = async (args, context) => {
  if (args.length !== 1 || !/^[1-9]\d*$/.test(args[0] ?? "")) {
    return context.usage();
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
};
