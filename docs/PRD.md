# Product Requirements Document — ClaudeTodo

**Version:** 1.0
**Date:** 2026-07-13
**Status:** Draft

## 1. Overview

ClaudeTodo is a lightweight task-management web application that lets users capture, track, and clear their to-dos. The goal is a fast, focused single-purpose app with the smallest credible feature set done well.

The app consists of a React (Vite) frontend and a Python (FastAPI) backend, communicating over a REST API.

## 2. Goals & Non-Goals

**Goals**
- Provide the core todo lifecycle: create, complete, delete.
- Deliver a responsive, single-page UI experience.
- Establish a clean separation between frontend and backend via a documented REST API.

**v1.1 Changes — Categorization**
Categorization (previously a v1 Non-Goal) is now in scope as a v1.1 expansion:
- Each todo belongs to exactly one category from a predefined set: `General`, `Work`, `Personal`, `Home`, `Errands`, `Other`.
- `General` is the default for new todos and for pre-existing todos migrated in place.
- A todo's category can be changed after creation via `PATCH /todos/{id}`.
- The UI provides a category picker in the create form, an inline picker on each todo, and a row of filter pills (including an `All` option) above the list. Filtering is performed client-side; no new endpoint is added.
- Categories are a fixed predefined list shared (hand-mirrored) between backend and frontend — there is no category CRUD and no `/categories` endpoint.

**Non-Goals (v1)**
- User accounts, authentication, or multi-tenancy.
- Due dates, priorities, or free-form tags (a single predefined category per todo is in scope; multi-tag is not).
- User-created / managed categories (the set is fixed for v1.1).
- Offline mode, sync, or collaboration.
- Mobile-native apps.

## 3. Users & Assumptions

- Single user, single device/browser session (no auth in v1).
- All data is scoped to the single shared todo list.
- The backend runs locally during development; deployment is out of scope for v1.

## 4. Functional Requirements

### 4.1 Todos
Each todo has the following fields:
- `id` — unique identifier (UUID).
- `title` — non-empty text string (max 255 chars).
- `completed` — boolean, defaults to `false`.
- `category` — one of the predefined categories; defaults to `General`.
- `created_at` — ISO-8601 timestamp.

### 4.2 Core Actions
1. **Create** — Add a new todo with a title (and optionally a category). Title must be non-empty after trim; category defaults to `General` and must be one of the predefined values.
2. **View** — Display all todos in a single list, newest first.
3. **Complete** — Toggle a todo's `completed` state (complete / un-complete).
4. **Re-categorize** — Change a todo's `category` via `PATCH /todos/{id}`.
5. **Delete** — Remove a todo permanently. Deletion requires a confirmation step to prevent accidental loss.

### 4.3 UI Behavior
- An input field with an "Add" affordance (button or Enter key) creates todos.
- Each todo row shows its title, a completion checkbox/control, and a delete control.
- Completed todos are visually distinguished (e.g. strikethrough / muted) but remain in the list.
- Empty-state messaging is shown when no todos exist.
- Form validation prevents creating todos with empty/whitespace-only titles; show inline error.

## 5. Technical Requirements

### 5.1 Backend — Python FastAPI
- REST API returning JSON.
- In-memory storage for v1 (a simple list/dict); data resets on server restart.
- Pydantic models for request/response validation.
- CORS enabled for the Vite dev server origin.
- Endpoints:

| Method | Path             | Description                                  |
|--------|------------------|----------------------------------------------|
| GET    | `/todos`         | List all todos (newest first)                |
| POST   | `/todos`         | Create a todo (title, optional category)     |
| PATCH  | `/todos/{id}`    | Update `completed` and/or `category`         |
| DELETE | `/todos/{id}`    | Delete a todo                                |

### 5.2 Frontend — React (Vite)
- React function components with hooks.
- Fetch-based API client layer (no heavy data library required for v1).
- Component breakdown: `App`, `TodoForm`, `TodoList`, `TodoItem`.
- A shared `categories.js` module holds the predefined category list (hand-mirrored from the backend) used by the form, the per-item picker, and the filter pills.
- Filtering is performed client-side in `App` (no server-side query parameter for v1.1).
- Styling: plain CSS or a lightweight solution; no design system required.

### 5.3 Error Handling
- Backend returns appropriate HTTP status codes (`200`, `201`, `400`, `404`, `422`).
- Frontend surfaces network/API errors to the user with a non-blocking message.

## 6. User Experience

- Minimal, distraction-free single-screen layout.
- Creating, completing, and deleting each take a single user action.
- Feedback is immediate: the UI updates optimistically or after API confirmation.

## 7. Success Metrics

- A user can create, complete, and delete a todo in under 3 interactions each.
- All four API endpoints function and return correct status codes.
- App loads and is interactive within ~1 second on a local dev setup.

## 8. Future Considerations

- Persistence (SQLite/Postgres) replacing in-memory storage.
- User accounts and per-user lists.
- Due dates, priorities, and tags.
- Filtering (all / active / completed) and bulk actions.
- Deployment configuration (containerization, CI).

## 9. Open Questions

- Should completed todos be auto-cleared after some period, or always remain until manually deleted?
- Should the list persist across server restarts in v1, or is in-memory acceptable?