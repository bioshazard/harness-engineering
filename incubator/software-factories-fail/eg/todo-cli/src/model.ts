export type Todo = {
  id: number;
  text: string;
  completed: boolean;
};

export type TodoState = {
  nextId: number;
  todos: Todo[];
};

export type CompleteResult = {
  state: TodoState;
  found: boolean;
  changed: boolean;
};

export type RenameResult = CompleteResult;

export function emptyState(): TodoState {
  return { nextId: 1, todos: [] };
}
