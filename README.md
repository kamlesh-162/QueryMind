# QueryMind

Ask questions in plain English across **SQLite**, **CSV**, and **Excel** files — get validated read-only SQL, clean tables, interactive charts, and saved chat history.

**[Live Demo →](https://frontend-alpha-nine-5lhccutpmg.vercel.app/)**

<p align="center">
  <img src="frontend/public/preview-bar.png" alt="QueryMind Bar Chart" width="32%" />
  <img src="frontend/public/preview-area.png" alt="QueryMind Area Chart" width="32%" />
  <img src="frontend/public/dashboard-preview.png" alt="QueryMind Donut Chart" width="32%" />
</p>

## Features

- **Multi-format uploads:** Upload `.db`/`.sqlite`/`.sqlite3`, large `.csv` files (chunked streaming into SQLite), or multi-sheet `.xlsx` workbooks (each sheet becomes its own table).
- **Natural Language to safe SQL:** Inspects database schema and generates single read-only `SELECT` / `WITH` queries using Gemini with automatic model fallback and SQL-error repair.
- **Strict Read-Only Protection:** Opens databases with `?mode=ro` and blocks write/admin SQL keywords and multi-statement queries.
- **Interactive Visualizations:** Built-in **Bar**, **Line**, **Area**, **Scatter**, and **Donut / Pie** charts powered by Chart.js inside every chat answer.
- **Clean Answer / Visualize / SQL Tabs:** Formatted multi-line SQL with one-click copy, sortable tables, and zero horizontal scrolling on SQL.
- **Persistent Saved Chats:** Conversations are stored in `chat_history.db` with rename/delete support.
- **Optional Supabase Auth:** Email/password and Google login wired across FastAPI and React, scoped per user when configured (see [DEPLOY.md](DEPLOY.md)).
- **Light & Dark Themes:** Soft monochrome light (`#f5f5f7`) and borderless elevated dark (`#09090b` → `#18181b` → `#27272a`) modes with circular reveal transitions.
- **Responsive UI:** Dedicated mobile/tablet drawer navigation, floating composers, and desktop split layout.

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS v4, Chart.js, Supabase JS
- **Backend:** FastAPI, Uvicorn, Python, Pandas, OpenPyXL, SQLite3
- **AI:** Google Gemini (`google-genai`) with fallback across `gemini-3.1-flash-lite` → `gemini-3.5-flash-lite` → `gemini-3.8-flash`
- **Auth (optional / deployed):** Supabase Auth (JWT verified via FastAPI)

## Project Structure

```text
├── frontend/              # React + Vite + Tailwind CSS v4 app
│   ├── public/            # Logos and landing showcase screenshots
│   └── src/
│       ├── components/    # Sidebar, Composer, ChatMessage, ChartView, DataTable, SettingsModal, SchemaDrawer
│       ├── lib/           # Supabase client helper
│       ├── pages/         # LandingPage, DashboardPage, AuthPage
│       └── utils/         # Theme reveal & formatting helpers
├── server.py              # FastAPI REST API & static frontend server
├── core.py                # Shared SQLite conversion, schema inspection, SQL safety & Gemini engine
├── chat_store.py          # SQLite persistence for saved chats (user-scoped when auth is enabled)
├── auth.py                # Lightweight Supabase JWT verifier for FastAPI
├── app.py                 # Original Streamlit backup app
├── requirements.txt       # Python dependencies
├── DEPLOY.md              # 3-step Supabase + Render + Vercel deployment guide
├── .env.example           # Backend environment variable template
└── frontend/.env.example  # Frontend environment variable template
```

## Run Locally

### 1. Backend setup
```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Create a `.env` file in the project root (see `.env.example`):
```env
GOOGLE_API_KEY=your_gemini_api_key_here
```

### 2. Frontend build
```powershell
Set-Location frontend
npm install
npm run build
Set-Location ..
```

### 3. Start the app
```powershell
.\.venv\Scripts\python.exe -m uvicorn server:app --host 127.0.0.1 --port 8000 --reload
```

Open **http://127.0.0.1:8000/** in your browser.

*(For frontend hot-reload during development, run `npm run dev` inside `frontend/` and open `http://localhost:5173/`.)*

## Authentication & Deployment

QueryMind runs cleanly **without** authentication in local dev mode. To enable Email/Password + Google login and deploy publicly to **Render** (backend) + **Vercel** (frontend) using **Supabase Auth**, follow the step-by-step guide in **[DEPLOY.md](DEPLOY.md)**.
