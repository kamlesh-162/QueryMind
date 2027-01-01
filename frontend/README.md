# QueryMind — React Frontend

This is the clean, beginner-friendly **React + Vite** frontend for QueryMind (all inside one `frontend/` folder).

---

## Folder Structure (What Each File Does)

```text
frontend/
├── index.html                  # Base HTML page + favicon + saved theme loader
├── package.json                # Dependencies (react, react-dom, chart.js, vite)
├── vite.config.js              # Proxies /api/* requests to FastAPI on port 8000
├── public/
│   └── logo.png                # Brand logo & favicon
└── src/
    ├── main.jsx                # Entry point — mounts <App /> into index.html
    ├── App.jsx                 # Switches between LandingPage & DashboardPage + holds theme
    ├── api.js                  # ALL backend fetch() calls in one place
    ├── styles.css              # Soft monochrome Dark & Light theme CSS
    ├── utils/
    │   └── theme.js            # Circular reveal theme toggle + localStorage helpers
    ├── pages/
    │   ├── LandingPage.jsx     # Plain dark monochrome landing page + footer reveal
    │   └── DashboardPage.jsx   # Main ChatGPT-style page (owns shared chat/DB state)
    └── components/
        ├── Sidebar.jsx         # Brand, + New chat, Dataset Info, Saved Chats, Settings btn
        ├── WelcomeScreen.jsx   # Centered logo, file dropzone, starter question chips
        ├── ChatMessage.jsx     # One chat bubble (Table / Visualize / SQL tabs)
        ├── DataTable.jsx       # Searchable & sortable table
        ├── ChartView.jsx       # Interactive Chart.js graphs + PNG export
        ├── Composer.jsx        # Sticky bottom input + paperclip upload
        ├── SettingsModal.jsx   # Theme, density, chart defaults, clear chats, reset
        └── SchemaDrawer.jsx    # Slide-out SQLite schema viewer
```

---

## How the React Flow Works (Simple Mental Model)

1. **`main.jsx`** mounts `<App />`.
2. **`App.jsx`** keeps only 2 pieces of state:
   - `page` (`"landing"` or `"dashboard"`) — synced with `#dashboard` in the URL.
   - `theme` (`"dark"` or `"light"`) — persisted in `localStorage` with the circular reveal animation.
3. **`DashboardPage.jsx`** is the single source of truth for:
   - `db` (active SQLite/CSV/Excel dataset)
   - `messages` (the current conversation bubbles)
   - `savedChats` (loaded from `chat_history.db` via `/api/chats`)
   - `prefs` (chart default, density, auto-open chart, auto-scroll)
4. It passes data **down as props** and actions **down as callbacks** (`onSend`, `onOpenChat`, `onDeleteChat`, `onChangeTheme`, etc.) to small, easy-to-read components.
5. Every backend request goes through **`src/api.js`**, so you never have to hunt for `fetch()` URLs across components.

---

## How to Run (2 Terminals)

### Terminal 1 — FastAPI Backend (port 8000)
```powershell
cd C:\Users\Kamlesh\Desktop\projects\SQLLM\llm
.\.venv\Scripts\python.exe -m uvicorn server:app --host 127.0.0.1 --port 8000 --reload
```

### Terminal 2 — React Frontend (port 5173)
```powershell
cd C:\Users\Kamlesh\Desktop\projects\SQLLM\llm\frontend
npm run dev
```

Open **http://localhost:5173** in your browser.
*(Vite automatically forwards all `/api/*` requests to FastAPI on port `8000`.)*

---

## Production Build
```powershell
cd C:\Users\Kamlesh\Desktop\projects\SQLLM\llm\frontend
npm run build
```
This outputs static files into `frontend/dist/`, which FastAPI serves directly at **http://127.0.0.1:8000/**!
