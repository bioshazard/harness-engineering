import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { emptyState, type TodoState } from "./domain.ts";

function isTodoState(value: unknown): value is TodoState {
  if (value === null || typeof value !== "object") return false;
  const state = value as Partial<TodoState>;
  return (
    Number.isInteger(state.nextId) &&
    (state.nextId ?? 0) > 0 &&
    Array.isArray(state.todos) &&
    state.todos.every(
      (todo) =>
        todo !== null &&
        typeof todo === "object" &&
        Number.isInteger(todo.id) &&
        typeof todo.text === "string" &&
        typeof todo.completed === "boolean",
    )
  );
}

export class TodoStore {
  constructor(readonly path: string) {}

  async load(): Promise<TodoState> {
    try {
      const value: unknown = JSON.parse(await readFile(this.path, "utf8"));
      if (!isTodoState(value)) throw new Error("Invalid todo state");
      return value;
    } catch (error) {
      if (
        error !== null &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "ENOENT"
      ) {
        return emptyState();
      }
      throw error;
    }
  }

  async save(state: TodoState): Promise<void> {
    await mkdir(dirname(this.path), { recursive: true });
    const temporaryPath = `${this.path}.${process.pid}.tmp`;
    await writeFile(temporaryPath, `${JSON.stringify(state, null, 2)}\n`);
    await rename(temporaryPath, this.path);
  }
}
