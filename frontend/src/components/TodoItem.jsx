import { CATEGORIES } from "../categories";

// A single todo row: completion toggle, title, category picker, and delete
// control. Delete requires a confirmation step to prevent accidental loss.
export default function TodoItem({ todo, onToggle, onDelete, onCategoryChange }) {
  function handleDelete() {
    if (window.confirm(`Delete "${todo.title}"? This cannot be undone.`)) {
      onDelete(todo.id);
    }
  }

  return (
    <li className={`todo-item${todo.completed ? " completed" : ""}`}>
      <label className="todo-toggle">
        <input
          type="checkbox"
          checked={todo.completed}
          onChange={() => onToggle(todo.id, !todo.completed)}
        />
        <span className="checkmark" aria-hidden="true" />
      </label>
      <span className="todo-title">{todo.title}</span>
      <select
        value={todo.category}
        onChange={(e) => onCategoryChange(todo.id, e.target.value)}
        aria-label={`Category for ${todo.title}`}
        className="category-select item-category"
      >
        {CATEGORIES.map((c) => (
          <option key={c} value={c}>{c}</option>
        ))}
      </select>
      <button type="button" className="delete-btn" onClick={handleDelete} aria-label={`Delete ${todo.title}`} title="Delete">
        <svg className="delete-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
    </li>
  );
}