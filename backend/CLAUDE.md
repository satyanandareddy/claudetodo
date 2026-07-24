# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with the Python backend (`backend/`). It is loaded automatically when working inside this directory; the repo-root `CLAUDE.md` covers shared context.

## Overview

A single-file FastAPI app (`main.py`) serving the ClaudeTodo REST API. Storage is SQLite (stdlib `sqlite3`) in a local file (`backend/todos.db` by default, overridable via the `CLAUDE_TODO_DB` env var) — todos persist across server restarts. There are no routers/services/repositories — everything lives in `main.py`. Only split into modules if a concrete need appears, and keep the storage/`_serialize`/`TodoOut` semantics intact.

## Commands

```bash
python -m venv .venv
source .venv/bin/activate        # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload        # serves http://localhost:8000
```

No test suite or linter is configured. Interactive API docs at `/docs` (Swagger UI) and `/redoc` are the fastest way to exercise endpoints manually.

## Architecture

### Request → response flow
1. FastAPI routes the request by method + path.
2. For `POST`/`PATCH`, the body is validated against a Pydantic model (`TodoCreate` / `TodoUpdate`); invalid bodies are rejected with `422` before the handler runs.
3. The handler reads/writes the SQLite `todos` table via the module-level `_conn` (guarded by `_lock`).
4. The handler returns a plain dict from `_serialize()`; FastAPI re-validates it against the `response_model` (`TodoOut`) before sending JSON.

`_serialize()` is the **single** mapping from an internal todo dict (built by `_row_to_dict()` from a `sqlite3.Row`) to the JSON response, and `TodoOut` is the contract the frontend depends on. When adding/changing a field, touch all the layers together: the `todos` table schema (`_init_db`), the INSERT/SELECT column lists, `_row_to_dict()`, `_serialize()`, and `TodoOut`.

### Pydantic models
- `TodoCreate` — request body for `POST /todos`; `title: str` with `min_length=1, max_length=255`.
- `TodoUpdate` — request body for `PATCH /todos/{id}`; `completed: bool` only (no `title` patch in v1).
- `TodoOut` — response shape: `{ id, title, completed, created_at }` (strings except `completed`).

Note: `TodoCreate`'s length constraint rejects empty/overlong titles via `422`, **but** the handler also calls `.strip()` and raises `400` for whitespace-only titles. Both checks are needed — Pydantic validates raw length, the handler validates non-empty-after-trim. Don't remove either.

### Storage
```python
DB_PATH = os.environ.get("CLAUDE_TODO_DB", str(Path(__file__).with_name("todos.db")))
_conn = sqlite3.connect(DB_PATH, check_same_thread=False)  # row_factory = sqlite3.Row
_lock = threading.Lock()
```
- SQLite file, default `backend/todos.db` (overridable via `CLAUDE_TODO_DB`). Persists across restarts. Schema created idempotently by `_init_db()` at import: `todos(id TEXT PK, title TEXT NOT NULL, completed INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`.
- `completed` is stored as `INTEGER` (0/1) in SQLite and converted to `bool` in `_row_to_dict()`. Keep that conversion so the `TodoOut` contract (boolean `completed`) stays intact.
- Single shared connection with `check_same_thread=False`, serialized by `_lock` around every operation. FastAPI runs sync handlers in a threadpool — the lock prevents cross-thread/recursive-cursor errors. `with _conn` commits on normal exit and rolls back on exception.
- Single process is still assumed for v1. `uvicorn --workers N` is not advised: each worker is a separate process with its own connection object to the same file (SQLite file locking will keep data consistent, but the multi-process story is out of scope here). Don't add workers without revisiting this.
- `created_at` is `datetime.now(timezone.utc).isoformat()`. `GET /todos` sorts by this via `ORDER BY created_at DESC`, which works because ISO-8601 sorts lexicographically. Keep timestamps timezone-aware and ISO-formatted or ordering breaks.
- `backend/todos.db` is gitignored (root `.gitignore`) — the local DB is not committed.

### Endpoints
```
GET    /health        -> {"status": "ok"}                         (200)
GET    /todos         -> [TodoOut]  newest first                  (200)
POST   /todos         -> TodoOut, 201  body: { "title": str }     (201 / 400 empty / 422 bad body)
PATCH  /todos/{id}    -> TodoOut       body: { "completed": bool }(200 / 404 / 422)
DELETE /todos/{id}    -> 204 no body                             (204 / 404)
```
Errors use `HTTPException` with a `detail` string: `400` empty title after trim, `404` unknown id, `422` Pydantic failure (auto-generated). The frontend's `api.js` reads `body.detail` and surfaces it to the user, so keep `detail` human-readable.

### CORS
Open to all origins (`allow_origins=["*"]`). The production frontend is served from a separate domain (a Render static site) whose hostname isn't known until deploy time, so the wildcard avoids enumerating it; safe for v1 because there's no auth or cookies. The Vite dev origin (`http://localhost:5173`) is covered by the wildcard. If you later tighten this to a specific origin list, remember to include whatever origin serves the frontend in each environment.

## Things this backend does NOT have (by design)
- No tests / no linter.
- No migrations — the schema is created idempotently by `_init_db()`; changing the schema means updating that `CREATE TABLE` (and handling any existing `todos.db` files by hand for now).
- No auth (single-user, local-dev scope).
- No PATCH for `title` (`TodoUpdate` carries only `completed`).
- No server-side delete confirmation — the PRD's confirmation step is a UI concern; the endpoint deletes on request.

## Extending the API — checklist
When adding/changing a todo field:
1. Add the column to the `todos` table in `_init_db()` (and to the INSERT/SELECT column lists in the handlers).
2. Add it to `_row_to_dict()`.
3. Add it to `_serialize()`.
4. Add it to `TodoOut`.
5. If user-writable, add to the request model (`TodoCreate`/`TodoUpdate`) and handler logic.
6. Update `frontend/src/api.js` (the call) and `frontend/src/App.jsx` (consumers) — the two sides share no code, only the `TodoOut` shape.
7. If the frontend dev origin changed, update CORS.