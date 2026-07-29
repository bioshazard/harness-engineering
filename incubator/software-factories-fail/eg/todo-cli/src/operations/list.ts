import type { Todo, TodoState } from "../model.ts";

export function listTodos(state: TodoState): Todo[] {
  return state.todos.map((todo) => ({ ...todo }));
}
