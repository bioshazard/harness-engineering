import { renameTodo } from "../operations/rename.ts";
import type { Command } from "./types.ts";

export const runRenameCommand: Command = async (args, context) => {
  const [rawId, ...textParts] = args;
  const text = textParts.join(" ").trim();
  if (!/^[1-9]\d*$/.test(rawId ?? "") || text.length === 0) {
    return context.usage();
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
};
