# Deploy QueryMind (Simple 3-Step Guide)

QueryMind uses **Supabase Auth** (email/password + Google login) and works **both locally and deployed**.

> When Supabase keys are **not set**, the app still runs cleanly in local open mode without errors.

---

## Step 1: Create a free Supabase project (2 minutes)
1. Go to [supabase.com](https://supabase.com) → **New Project**.
2. Open **Project Settings → API** and copy:
   - **Project URL** (`https://xxxx.supabase.co`)
   - **anon / public key**
3. *(Optional, for Google Login)* Go to **Authentication → Providers → Google**, toggle it on, and add your Google OAuth Client ID & Secret.
4. Go to **Authentication → URL Configuration**:
   - Set **Site URL** to your frontend URL (e.g., `http://localhost:5173` locally, or `https://your-app.vercel.app` after deploying).
   - Add both URLs to **Redirect URLs** with `/#dashboard` (e.g., `https://your-app.vercel.app/#dashboard`).

---

## Step 2: Test login locally
1. Copy `.env.example` values into your root `.env`:
   ```env
   GOOGLE_API_KEY=...
   SUPABASE_URL=https://xxxx.supabase.co
   SUPABASE_ANON_KEY=your_anon_key
   ```
2. Create `frontend/.env` (copy from `frontend/.env.example`):
   ```env
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=your_anon_key
   VITE_API_BASE=
   ```
3. Run the backend and rebuild the frontend:
   ```powershell
   Set-Location frontend; npm run build
   Set-Location ..; .\.venv\Scripts\python.exe -m uvicorn server:app --host 127.0.0.1 --port 8000 --reload
   ```

---

## Step 3: Deploy (Free Tiers)

### Backend → Render
1. Push this repo to GitHub.
2. On [render.com](https://render.com) → **New Web Service** → connect your repo.
3. Settings:
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn server:app --host 0.0.0.0 --port $PORT`
4. Environment Variables:
   - `GOOGLE_API_KEY`
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `CORS_ORIGINS` = `https://your-app.vercel.app` (add your Vercel URL once Step 3b is live)

### Frontend → Vercel
1. On [vercel.com](https://vercel.com) → **Add New Project** → import the same GitHub repo.
2. Settings:
   - **Root Directory:** `frontend`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Environment Variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_API_BASE` = `https://your-render-backend.onrender.com` (no trailing slash)
4. Click **Deploy**, then paste your Vercel URL into **Render's `CORS_ORIGINS`** and **Supabase's Redirect URLs**.
