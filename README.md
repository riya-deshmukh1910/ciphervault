# CipherVault — Encrypt It. Hide It. Protect It.

A full-stack security web app: **text encryption**, **image steganography**, **image encryption**, **secure file sharing** and an **image security analyzer** — with real accounts, a real database and no dummy data. Every number on the dashboard is counted from your own database records.

| Layer | Tech |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Lucide, Axios |
| Backend | FastAPI, SQLAlchemy 2, Alembic, Pydantic v2, JWT (PyJWT) |
| Crypto | AES-256-GCM (`cryptography`) + Argon2id (`argon2-cffi`) — no homemade algorithms |
| Images | Pillow + NumPy |
| Database / storage | PostgreSQL (Supabase) + private object storage |
| Deploy | Vercel (frontend) · Render (backend) · Supabase (DB + storage) |

## Features
- **Text encryption** – password → Argon2id key → AES-256-GCM. Wrong password *or* tampering is detected.
- **Steganography** – hides an *encrypted* message in a PNG's pixel least-significant bits; capacity check; extraction with password.
- **Image encryption** – any PNG/JPEG/GIF/WebP/BMP → `.cvault` file (file name hidden too); decrypts byte-for-byte.
- **Secure sharing** – random link token (only its hash is stored), expiry (1 h / 24 h / 7 d), one-time or limited access, optional password, QR code, revoke, access log, files encrypted at rest in private storage. One-time access is enforced atomically in the database.
- **Security analyzer** – SHA-256, integrity check against a trusted hash, EXIF/metadata, data appended after the image, large text chunks, CipherVault's own hidden-data signature, per-channel LSB statistics (chi-square pairs-of-values test).
- **Accounts** – Argon2id password hashes, JWT login, rate-limited login/register, per-user data isolation, activity history that never stores messages, passwords or keys.

## Run it on your computer

You need: **Node.js 18+**, **Python 3.11+**, and a **PostgreSQL** database (a free Supabase project is easiest).

### 1. Backend (the server)
```bash
cd backend                        # go into the backend folder
python -m venv .venv              # create a private "box" for this project's Python packages
source .venv/bin/activate         # enter the box   (Windows: .venv\Scripts\activate)
pip install -r requirements.txt   # install every package listed in requirements.txt
cp .env.example .env              # create your own settings file (Windows: copy .env.example .env)
```
Open `backend/.env` and set two things:
1. `DATABASE_URL` – your Supabase *Session pooler* connection string (special characters in the password must be URL-encoded, `@` → `%40`).
2. `JWT_SECRET_KEY` – run `python -c "import secrets; print(secrets.token_urlsafe(64))"` and paste the output.

```bash
alembic upgrade head              # create the database tables (a "migration")
uvicorn app.main:app --reload     # start the API at http://localhost:8000  (try http://localhost:8000/docs)
```
Shared files are saved in `backend/storage/` while developing (`STORAGE_BACKEND=local`).

### 2. Frontend (the website)
In a **second** terminal:
```bash
cd frontend
npm install                       # download the website's packages
cp .env.example .env              # settings file; defaults point to http://localhost:8000
npm run dev                       # start the website at http://localhost:5173
```
Open http://localhost:5173, create an account and use every feature.
(`VITE_UI_PREVIEW=true` in `frontend/.env` is only for looking at the design without a backend — keep it `false`.)

## Run the tests
```bash
cd backend
pytest -q                         # 65 tests, fast (in-memory SQLite)
# same tests on PostgreSQL – use an EMPTY test database, the tests create and drop tables:
TEST_DATABASE_URL=postgresql://user:pass@localhost:5432/test_db pytest -q
```
The PostgreSQL run also executes a concurrency test proving a one-time link can be opened by only one of 12 simultaneous requests.

## Deploy
See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) (Supabase → Render → Vercel). `render.yaml` and `frontend/vercel.json` are included.

## Project structure
```
backend/app/
  core/       config, database, security (JWT, Argon2id), crypto (AES-GCM), storage, rate limiting
  models/     SQLAlchemy tables      schemas/  request/response shapes
  services/   business logic (text, stego, image crypto, sharing, analyzer, activity)
  routes/     HTTP endpoints         main.py   app, CORS, security headers
backend/alembic/   database migrations      backend/tests/   automated tests
frontend/src/  pages, components, services (API calls), context, hooks, utils
database/schema.sql   generated SQL of the schema      docs/   API + project documentation
```

## Honest security notes (read before presenting this project)
- **LSB steganography is not invisible to analysis.** Statistical tools can detect it, especially for large messages. The message is encrypted first, so even if found it can't be read without the password — but its *existence* can be detected. It only survives lossless PNG: JPEG conversion, resizing or social-media re-compression destroys it.
- **The analyzer gives hints, not proof.** It cannot certify that an image is clean; small messages or other hiding tools can pass every check. It can also flag ordinary noisy or synthetic images.
- **Server-side encryption means the server sees your password and plaintext while processing** (over HTTPS). That is fine for a portfolio/learning app, but it is not end-to-end encryption. For true E2EE the crypto would move into the browser.
- Registration reveals whether an email/username is taken (409) — a usability trade-off.
- Login tokens are kept in `localStorage` (simple, but readable by any script injected into the page; the app renders no raw HTML). Tokens expire after 60 minutes; there is no refresh/logout-everywhere yet.
- Rate limiting is in memory per process (fine for one Render instance; use Redis to scale).
- Shared files are encrypted with a server-held key (`FILE_ENCRYPTION_KEY`, or derived from `JWT_SECRET_KEY`): it protects against storage leaks, not against a compromised server.
- Supabase Storage is tested with a simulated API, not a live bucket — run the deployment checklist once after deploying.
