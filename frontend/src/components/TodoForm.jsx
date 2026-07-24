import { useState } from "react";
import { CATEGORIES, DEFAULT_CATEGORY } from "../categories";

// Form for creating a new todo. Validates that the title is non-empty
// after trimming and shows an inline error otherwise. The category picker
// mirrors the backend's TodoCreate constraints (known category only).
export default function TodoForm({ onAdd }) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(DEFAULT_CATEGORY);
  const [error, setError] = useState("");

  function submit(event) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Please enter a title.");
      return;
    }
    if (trimmed.length > 255) {
      setError("Title must be 255 characters or fewer.");
      return;
    }
    if (!CATEGORIES.includes(category)) {
      setError("Please choose a valid category.");
      return;
    }
    setError("");
    onAdd(trimmed, category);
    setTitle("");
    setCategory(DEFAULT_CATEGORY);
  }

  return (
    <form className="todo-form" onSubmit={submit}>
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="What needs to be done?"
        maxLength={255}
        aria-label="Todo title"
      />
      <select
        value={category}
        onChange={(e) => setCategory(e.target.value)}
        aria-label="Todo category"
        className="category-select"
      >
        {CATEGORIES.map((c) => (
          <option key={c} value={c}>{c}</option>
        ))}
      </select>
      <button type="submit">Add</button>
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  );
}