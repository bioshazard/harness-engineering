import type { CompleteResult, TodoState } from "./src/domain.ts";

export function completeEveryTodo(state: TodoState, id: number): CompleteResult {
  const found = state.todos.some((todo) => todo.id === id);
  if (!found) return { state, found: false, changed: false };
  return {
    state: {
      nextId: state.nextId,
      todos: state.todos.map((todo) => ({ ...todo, completed: true })),
    },
    found: true,
    changed: state.todos.some((todo) => !todo.completed),
  };
}
