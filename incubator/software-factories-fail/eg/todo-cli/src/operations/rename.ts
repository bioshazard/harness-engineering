import type { RenameResult, TodoState } from "../model.ts";

export function renameTodo(
  state: TodoState,
  id: number,
  input: string,
): RenameResult {
  const text = input.trim();
  if (text.length === 0) throw new Error("Todo text must not be empty");
  const target = state.todos.find((todo) => todo.id === id);
  if (!target) return { state, found: false, changed: false };
  if (target.text === text) return { state, found: true, changed: false };
  return {
    state: {
      nextId: state.nextId,
      todos: state.todos.map((todo) =>
        todo.id === id ? { ...todo, text } : todo,
      ),
    },
    found: true,
    changed: true,
  };
}
