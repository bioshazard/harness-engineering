import type { Todo, TodoState } from "../model.ts";

export function addTodo(
  state: TodoState,
  input: string,
): { state: TodoState; todo: Todo } {
  const text = input.trim();
  if (text.length === 0) throw new Error("Todo text must not be empty");
  const todo = { id: state.nextId, text, completed: false };
  return {
    todo,
    state: { nextId: state.nextId + 1, todos: [...state.todos, todo] },
  };
}
