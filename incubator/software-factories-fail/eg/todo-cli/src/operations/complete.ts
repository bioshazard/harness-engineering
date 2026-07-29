import type { CompleteResult, TodoState } from "../model.ts";

export function completeTodo(state: TodoState, id: number): CompleteResult {
  const target = state.todos.find((todo) => todo.id === id);
  if (!target) return { state, found: false, changed: false };
  if (target.completed) return { state, found: true, changed: false };
  return {
    state: {
      nextId: state.nextId,
      todos: state.todos.map((todo) =>
        todo.id === id ? { ...todo, completed: true } : todo,
      ),
    },
    found: true,
    changed: true,
  };
}
