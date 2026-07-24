import { useCallback, useEffect, useState } from "react";
import { createTodo, deleteTodo, getTodos, updateTodo } from "./api";
import TodoForm from "./components/TodoForm";
import TodoList from "./components/TodoList";
import { FILTER_OPTIONS } from "./categories";
import "./App.css";

function App() {
  const [todos, setTodos] = useState([]);
  const [notice, setNotice] = useState("");
  const [filterCategory, setFilterCategory] = useState("All");

  // Load todos on mount.
  const loadTodos = useCallback(async () => {
    try {
      setTodos(await getTodos());
    } catch (err) {
      setNotice(`Could not load todos: ${err.message}`);
    }
  }, []);

  useEffect(() => {
    loadTodos();
  }, [loadTodos]);

  async function handleAdd(title, category) {
    try {
      const created = await createTodo(title, category);
      setTodos((prev) => [created, ...prev]);
      setNotice("");
    } catch (err) {
      setNotice(`Could not add todo: ${err.message}`);
    }
  }

  async function handleToggle(id, completed) {
    // Optimistic update: flip locally, revert on failure.
    const prev = todos;
    setTodos((cur) => cur.map((t) => (t.id === id ? { ...t, completed } : t)));
    try {
      await updateTodo(id, completed);
      setNotice("");
    } catch (err) {
      setTodos(prev);
      setNotice(`Could not update todo: ${err.message}`);
    }
  }

  async function handleCategoryChange(id, category) {
    // Optimistic update: re-file locally, revert on failure.
    const prev = todos;
    setTodos((cur) => cur.map((t) => (t.id === id ? { ...t, category } : t)));
    try {
      await updateTodo(id, prev.find((t) => t.id === id).completed, category);
      setNotice("");
    } catch (err) {
      setTodos(prev);
      setNotice(`Could not update todo: ${err.message}`);
    }
  }

  async function handleDelete(id) {
    const prev = todos;
    setTodos((cur) => cur.filter((t) => t.id !== id));
    try {
      await deleteTodo(id);
      setNotice("");
    } catch (err) {
      setTodos(prev);
      setNotice(`Could not delete todo: ${err.message}`);
    }
  }

  const visibleTodos =
    filterCategory === "All" ? todos : todos.filter((t) => t.category === filterCategory);

  const remaining = visibleTodos.filter((t) => !t.completed).length;
  const countText = `${remaining} of ${visibleTodos.length} remaining`;

  return (
    <div className="app">
      <h1>ClaudeTodo</h1>
      <p className="todo-count" aria-live="polite">{countText}</p>
      <TodoForm onAdd={handleAdd} />
      {notice && <p className="notice" role="alert">{notice}</p>}
      <div className="filter-bar" role="group" aria-label="Filter by category">
        {FILTER_OPTIONS.map((c) => (
          <button
            key={c}
            type="button"
            className={`filter-pill${c === filterCategory ? " active" : ""}`}
            onClick={() => setFilterCategory(c)}
            aria-pressed={c === filterCategory}
          >
            {c}
          </button>
        ))}
      </div>
      <TodoList
        todos={visibleTodos}
        onToggle={handleToggle}
        onDelete={handleDelete}
        onCategoryChange={handleCategoryChange}
      />
    </div>
  );
}

export default App;