# Deploying CipherVault (free tiers)

Order: **Supabase → Render → Vercel → back to Render (CORS)**.

## 1. Supabase (database + private file storage)
1. Create a project. Save the database password.
2. *Project → Connect*: copy the **Session pooler** connection string (works from Render; direct connections are IPv6-only).
   If the password has `@ # / : %`, URL-encode them (`@` → `%40`).
3. *Storage → New bucket*: name `ciphervault-private`, leave **Public bucket OFF**.
4. *Project Settings → API*: copy the **Project URL** and the **service_role** key (server-only secret!).

## 2. Render (backend)
1. New → Web Service → connect your GitHub repo, **Root Directory** `backend` (or use the `render.yaml` Blueprint).
2. Build: `pip install -r requirements.txt` · Start:
   `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips="*"`
3. Health check path: `/health`
4. Environment variables: `ENVIRONMENT=production`, `DATABASE_URL`, `JWT_SECRET_KEY` (random 64+ chars),
   `STORAGE_BACKEND=supabase`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `SUPABASE_BUCKET=ciphervault-private`,
   `FILE_ENCRYPTION_KEY` (recommended, see backend/.env.example), `CORS_ORIGINS=https://<your-vercel-app>.vercel.app`.
5. Free tier sleeps after inactivity: the first request after a pause takes ~30–60 s.

## 3. Vercel (frontend)
1. Import the repo, **Root Directory** `frontend`, framework Vite.
2. Environment variable: `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`
3. `frontend/vercel.json` already makes deep links like `/share/<token>` work.
4. Put the Vercel URL into Render's `CORS_ORIGINS` and redeploy the backend.

## Checklist after deploying
- `https://<render>/health` returns `{"status":"ok","database":"up"}`
- Register → Login → encrypt text → hide/extract in an image → create a share link and open it in a private window.
- `/docs` returns 404 in production (API docs are hidden on purpose).

## Notes
- **Storage is not tested against live Supabase** in this repo's test-suite (it is tested with a simulated Supabase API). Do step 3's checklist once after deploying.
- Rate limiting is in memory per server process. Run one instance, or move it to Redis if you scale out.
