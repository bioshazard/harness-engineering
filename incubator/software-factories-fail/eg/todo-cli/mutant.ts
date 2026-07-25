import type {
  CompleteResult,
  RenameResult,
  TodoState,
} from "./src/domain.ts";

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

export function renameWithNewIdentity(
  state: TodoState,
  id: number,
  input: string,
): RenameResult {
  const target = state.todos.find((todo) => todo.id === id);
  if (!target) return { state, found: false, changed: false };
  return {
    state: {
      nextId: state.nextId + 1,
      todos: state.todos.map((todo) =>
        todo.id === id
          ? { ...todo, id: state.nextId, text: input.trim() }
          : todo,
      ),
    },
    found: true,
    changed: true,
  };
}
