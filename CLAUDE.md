# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

ClaudeTodo is a two-project monorepo: a React (Vite) frontend and a Python (FastAPI) backend that communicate over a REST API. There is no shared package — the two sides are coupled only by the API contract below. The product scope for v1 is defined in `docs/PRD.md`; treat that document as the source of truth for intended behavior (e.g. delete requires a confirmation step, which is not yet implemented in the UI).

## Commands

### Backend (`backend/`)
```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload        # serves http://localhost:8000
```
There is no test suite or linter configured for the backend. The FastAPI app exposes interactive docs at `/docs` (Swagger UI) and `/redoc` when running.

### Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev        # Vite dev server at http://localhost:5173
npm run build      # production build to dist/
npm run lint       # oxlint (config in .oxlintrc.json)
npm run preview    # serve the production build
```
There is no test runner configured. Lint rules enable `react/rules-of-hooks` (error) and `react/only-export-components` (warn, `allowConstantExport`).

## Architecture

### Backend (`backend/main.py`)
The entire API lives in a single `main.py` — no routers, services, or storage modules. Key points:

- **Storage is SQLite** (stdlib `sqlite3`) in a local file, `backend/todos.db` by default (overridable via the `CLAUDE_TODO_DB` env var). Todos persist across server restarts. The schema is created idempotently by `_init_db()` at import; there is no migration tool.
- **Pydantic models** drive validation and response shaping: `TodoCreate` (validates title length 1–255), `TodoUpdate` (just `completed: bool`), `TodoOut` (response shape with `from_attributes`).
- `_row_to_dict()` maps a `sqlite3.Row` to the internal todo dict (converting `completed` int→bool), and `_serialize()` maps that dict to the JSON response. Keep new fields flowing through the table schema, `_row_to_dict()`, `_serialize`, and `TodoOut` together.
- **CORS** is open to all origins (`allow_origins=["*"]`) so the production frontend — served from a separate Render domain whose hostname isn't known until deploy time — can call the API. Safe for v1 (no auth/cookies); the Vite dev origin is covered too.

REST endpoints:
```
GET    /health        -> {"status": "ok"}
GET    /todos         -> [TodoOut]  (newest first, sorted by created_at desc)
POST   /todos         -> TodoOut, 201  (body: { "title": str })
PATCH  /todos/{id}    -> TodoOut       (body: { "completed": bool })
DELETE /todos/{id}    -> 204 no body
```
Error responses use FastAPI's `HTTPException` with a `detail` string; `400` for empty title, `404` for unknown id.

### Frontend (`frontend/src/`)
React 19 + Vite, no router, no global state library — `App.jsx` is the only stateful component.

- **`api.js`** — thin `fetch`-based client. All endpoints go through one `request()` helper that sets `Content-Type: application/json`, treats `204` as `null`, and throws an `Error` whose `.message` is the backend's `detail` (or a fallback status string). API base URL comes from `VITE_API_BASE` env, defaulting to `http://localhost:8000`. Every component-facing API call goes through this file — do not call `fetch` directly from components.
- **`App.jsx`** — owns the `todos` array and a transient `notice` error string. `handleToggle` and `handleDelete` use **optimistic updates**: mutate local state first, revert to the captured `prev` snapshot on failure. Preserve this pattern when adding mutating actions.
- **`components/`** — presentational: `TodoForm` (local input + inline validation mirroring the backend's 1–255 char rule), `TodoList` (renders or shows empty-state), `TodoItem`. They receive handlers via props; no direct API calls.

### Frontend↔Backend contract
The two sides share no code. The coupling is the `TodoOut` shape: `{ id, title, completed, created_at }` (all strings except `completed` which is boolean). When changing a field, update `TodoOut` + `_serialize` in `main.py` and the consumers in `App.jsx` / `api.js` together.

## Conventions

- Backend is a single-file API for v1; only split into modules if a clear need appears, and keep the SQLite storage + `_serialize`/`TodoOut` semantics intact.
- Frontend validation in `TodoForm` mirrors the backend's `TodoCreate` constraints on purpose — keep them in sync.