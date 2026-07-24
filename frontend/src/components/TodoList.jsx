import TodoItem from "./TodoItem";

// Renders the full list, or an empty-state message when there are no todos.
export default function TodoList({ todos, onToggle, onDelete, onCategoryChange }) {
  if (todos.length === 0) {
    return <p className="empty-state">No todos yet. Add one above to get started.</p>;
  }

  return (
    <ul className="todo-list">
      {todos.map((todo) => (
        <TodoItem
          key={todo.id}
          todo={todo}
          onToggle={onToggle}
          onDelete={onDelete}
          onCategoryChange={onCategoryChange}
        />
      ))}
    </ul>
  );
}