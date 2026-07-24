// Thin fetch-based client for the ClaudeTodo API.
// All functions return parsed JSON or throw an Error with a useful message.

// API base URL. In dev this defaults to the local backend. In production the
// VITE_API_BASE env var (set on Render) points at the backend's public URL; a
// value without a scheme is treated as a hostname and https:// is prepended, so
// the env var may be either a bare hostname or a full URL.
const _rawBase = import.meta.env.VITE_API_BASE ?? "http://localhost:8000";
const API_BASE =
  _rawBase && !_rawBase.startsWith("http") ? `https://${_rawBase}` : _rawBase;

async function request(path, options = {}) {
  // Pull `headers` out so a caller passing custom headers merges with (not
  // replaces) our default Content-Type.
  const { headers, ...rest } = options;
  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: { "Content-Type": "application/json", ...headers },
  });

  if (res.status === 204) return null;

  let body = null;
  try {
    body = await res.json();
  } catch {
    // No JSON body — fall through to error below on failure.
  }

  if (!res.ok) {
    const detail = body?.detail || `Request failed (${res.status})`;
    throw new Error(detail);
  }
  return body;
}

export function getTodos() {
  return request("/todos");
}

export function createTodo(title, category) {
  return request("/todos", {
    method: "POST",
    body: JSON.stringify({ title, category }),
  });
}

export function updateTodo(id, completed, category) {
  // `completed` is always sent; `category` is sent only when provided so a
  // toggle-only call does not touch the stored category.
  const body = { completed };
  if (category !== undefined) body.category = category;
  return request(`/todos/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function deleteTodo(id) {
  return request(`/todos/${id}`, { method: "DELETE" });
}
