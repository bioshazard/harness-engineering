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

export function listTodos(state: TodoState): Todo[] {
  return state.todos.map((todo) => ({ ...todo }));
}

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
