# FlickForge

A small, app-less interactive media platform. Creators define interactive experiences as a JSON spec; viewers open a share link on a phone and play them instantly in the browser.

## Architecture

```text
  Creator / Editor (/editor.html)
         │  POST /api/experiences (X-API-Key)
         ▼
  ┌─────────────────────────────────────┐
  │         FastAPI Backend             │
  │  validator.py │ auth.py │ rate_limit│
  │  experiences  │ analytics (funnel)  │
  └──────┬──────────────────────┬───────┘
         │                      │
         ▼                      ▼
   SQLite / Postgres     Viewer (/index.html?id=...)
                         ├─ AssetLoader (preload + fallback)
                         ├─ SceneStateMachine & Animation
                         ├─ Renderer (2D Canvas, 60 fps)
                         ├─ InputHandler (tap, swipe, hold)
                         └─ AnalyticsTracker (offline queue)
```

## Quick Start (< 5 Minutes)

### Backend
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```
API docs are available at `http://localhost:8000/docs`.

### Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` for the player or `http://localhost:5173/editor.html` for the editor.

### Docker
```bash
docker compose up --build
```

## API Overview

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/experiences` | `X-API-Key` | Create experience, returns `share_id` |
| `GET` | `/api/experiences` | `X-API-Key` | List all experiences |
| `GET` | `/api/experiences/{share_id}` | Public | Fetch experience spec |
| `PUT` | `/api/experiences/{share_id}` | `X-API-Key` | Update experience spec |
| `DELETE` | `/api/experiences/{share_id}` | `X-API-Key` | Delete experience |
| `POST` | `/api/experiences/{share_id}/analytics/events` | Public | Record `view`, `tap`, `scene_change`, `completion` |
| `GET` | `/api/experiences/{share_id}/analytics/funnel` | `X-API-Key` | Get views, scene drop-off, completion rate |

## Performance Measurements
- **Frontend Production Bundle (`vite build`):**
  - `Engine.js`: 9.39 kB (3.39 kB gzip)
  - `main.js` (Player): 3.71 kB (1.62 kB gzip)
  - `editor.js` (Editor): 1.87 kB (0.95 kB gzip)
- **Frame Budget:** 2D Canvas `requestAnimationFrame` loop tracks `lastFrameTimeMs` via `Player.getLastFrameTimeMs()`, targeting < 16.6 ms (60 fps).
