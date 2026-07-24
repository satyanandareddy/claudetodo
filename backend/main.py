"""ClaudeTodo API — FastAPI backend with SQLite-backed todo storage.

Endpoints:
  GET    /health        -> {"status": "ok"}
  GET    /todos         -> list all todos (newest first)
  POST   /todos         -> create a todo
  PATCH  /todos/{id}    -> update a todo (completed state)
  DELETE /todos/{id}    -> delete a todo
"""

import os
import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

app = FastAPI(title="ClaudeTodo API")

# Predefined category set (v1.1). The single source of truth on the backend;
# the frontend hand-mirrors this list (see frontend/src/categories.js). Keep
# them in sync — there is no shared package between the two sides.
CATEGORIES = ["General", "Work", "Personal", "Home", "Errands", "Other"]
DEFAULT_CATEGORY = "General"

# Accept requests from any origin. In production the frontend is served from a
# different domain (a Render static site) than this API, and that domain isn't
# known until deploy time — wildcard is safe here because v1 has no auth or
# cookies. The Vite dev origin (http://localhost:5173) is covered by the
# wildcard too.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# --- Pydantic models --------------------------------------------------------

class TodoCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255, description="Todo title; whitespace is trimmed.")
    category: str = Field(default=DEFAULT_CATEGORY, description="Category; must be one of CATEGORIES.")

    @field_validator("category")
    @classmethod
    def _category_must_be_known(cls, v: str) -> str:
        if v not in CATEGORIES:
            raise ValueError(f"Unknown category: {v!r}. Must be one of {CATEGORIES}.")
        return v


class TodoUpdate(BaseModel):
    completed: bool
    category: str | None = Field(default=None, description="Optional new category; must be one of CATEGORIES.")

    @field_validator("category")
    @classmethod
    def _category_must_be_known(cls, v: str | None) -> str | None:
        if v is not None and v not in CATEGORIES:
            raise ValueError(f"Unknown category: {v!r}. Must be one of {CATEGORIES}.")
        return v


class TodoOut(BaseModel):
    id: str
    title: str
    completed: bool
    category: str
    created_at: str


    model_config = {"from_attributes": True}


# --- SQLite storage ---------------------------------------------------------
# Persists across server restarts. A single shared connection guarded by a lock
# is thread-safe under FastAPI's sync-handler threadpool (default uvicorn run).
DB_PATH = os.environ.get("CLAUDE_TODO_DB", str(Path(__file__).with_name("todos.db")))
_conn = sqlite3.connect(DB_PATH, check_same_thread=False)
_conn.row_factory = sqlite3.Row
_lock = threading.Lock()


def _init_db() -> None:
    """Create the todos table if it does not already exist (idempotent).

    Also migrates pre-v1.1 databases in place: if an existing todos table
    lacks the `category` column, add it with the default category. There is
    no migration tool, so this guarded ALTER is the hand-rolled equivalent.
    """
    with _lock, _conn:
        _conn.execute(
            "CREATE TABLE IF NOT EXISTS todos ("
            " id TEXT PRIMARY KEY,"
            " title TEXT NOT NULL,"
            " completed INTEGER NOT NULL DEFAULT 0,"
            " category TEXT NOT NULL DEFAULT 'General',"
            " created_at TEXT NOT NULL)"
        )
        columns = {row["name"] for row in _conn.execute("PRAGMA table_info(todos)").fetchall()}
        if "category" not in columns:
            _conn.execute(
                "ALTER TABLE todos ADD COLUMN category TEXT NOT NULL DEFAULT 'General'"
            )
        # Migrate v1.1-era rows stored under the previous default name to
        # "General". Idempotent: a no-op once no "Uncategorized" rows remain.
        _conn.execute(
            "UPDATE todos SET category = 'General' WHERE category = 'Uncategorized'"
        )


_init_db()


def _row_to_dict(row: sqlite3.Row | None) -> dict | None:
    """Map a stored row to the internal todo dict shape (completed as bool)."""
    if row is None:
        return None
    return {
        "id": row["id"],
        "title": row["title"],
        "completed": bool(row["completed"]),
        "category": row["category"],
        "created_at": row["created_at"],
    }


def _serialize(todo: dict) -> dict:
    """Return a JSON-serialisable copy of a stored todo."""
    return {
        "id": todo["id"],
        "title": todo["title"],
        "completed": todo["completed"],
        "category": todo["category"],
        "created_at": todo["created_at"],
    }


# --- Endpoints ---------------------------------------------------------------

@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/todos", response_model=list[TodoOut])
def list_todos():
    """Return all todos, newest first (ISO-8601 sorts lexicographically)."""
    with _lock:
        rows = _conn.execute("SELECT * FROM todos ORDER BY created_at DESC").fetchall()
    return [_serialize(_row_to_dict(r)) for r in rows]


@app.post("/todos", response_model=TodoOut, status_code=status.HTTP_201_CREATED)
def create_todo(payload: TodoCreate):
    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Title must not be empty.")

    todo = {
        "id": str(uuid4()),
        "title": title,
        "completed": False,
        "category": payload.category,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    with _lock, _conn:
        _conn.execute(
            "INSERT INTO todos (id, title, completed, category, created_at) VALUES (?, ?, ?, ?, ?)",
            (todo["id"], todo["title"], int(todo["completed"]), todo["category"], todo["created_at"]),
        )
    return _serialize(todo)


@app.patch("/todos/{todo_id}", response_model=TodoOut)
def update_todo(todo_id: str, payload: TodoUpdate):
    with _lock, _conn:
        # `completed` is always sent; `category` is updated only when provided.
        if payload.category is not None:
            cur = _conn.execute(
                "UPDATE todos SET completed = ?, category = ? WHERE id = ?",
                (int(payload.completed), payload.category, todo_id),
            )
        else:
            cur = _conn.execute(
                "UPDATE todos SET completed = ? WHERE id = ?",
                (int(payload.completed), todo_id),
            )
        if cur.rowcount == 0:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Todo not found.")
        row = _conn.execute("SELECT * FROM todos WHERE id = ?", (todo_id,)).fetchone()
    return _serialize(_row_to_dict(row))


@app.delete("/todos/{todo_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_todo(todo_id: str):
    with _lock, _conn:
        cur = _conn.execute("DELETE FROM todos WHERE id = ?", (todo_id,))
    if cur.rowcount == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Todo not found.")
    return None