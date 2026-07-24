# ClaudeTodo

ClaudeTodo is a lightweight task-management app for capturing, completing, and deleting to-dos. It is a single-page React frontend talking to a Python FastAPI backend over a REST API.

This repository is scaffolded from the [PRD](docs/PRD.md). Currently the app provides a minimal starting structure: a backend health endpoint and a placeholder frontend. The full todo lifecycle (create, complete, delete) will be implemented per the PRD.

## Structure

```
claudetodo/
├── docs/
│   └── PRD.md          # Product requirements document
├── backend/            # FastAPI app
│   ├── main.py         # API entrypoint (GET /health)
│   └── requirements.txt
└── frontend/           # Vite + React app
    └── src/
        └── App.jsx     # Placeholder ("Hello ClaudeTodo")
```

## Running the backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate    # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload
```

The API serves `GET /health` returning `{"status": "ok"}` at http://localhost:8000/health.

> The `.venv/` directory should not be committed; it is created locally inside `backend/`.

## Running the frontend

```bash
cd frontend
npm install
npm run dev
```

The dev server runs at http://localhost:5173 and shows the "Hello ClaudeTodo" placeholder.

## Tech stack

- **Frontend:** React + Vite
- **Backend:** Python + FastAPI (served by uvicorn)