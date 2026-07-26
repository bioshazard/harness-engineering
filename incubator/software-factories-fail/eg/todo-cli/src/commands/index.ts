import { runAddCommand } from "./add.ts";
import { runCompleteCommand } from "./complete.ts";
import { runListCommand } from "./list.ts";
import { runRenameCommand } from "./rename.ts";
import type { Command } from "./types.ts";

export const commands: Readonly<Record<string, Command>> = {
  add: runAddCommand,
  done: runCompleteCommand,
  list: runListCommand,
  rename: runRenameCommand,
};
