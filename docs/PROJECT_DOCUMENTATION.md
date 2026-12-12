# CipherVault — Project Documentation

## 1. System architecture

```
 Browser (React SPA, Vercel)
        │  HTTPS + JWT (Authorization: Bearer …)
        ▼
 FastAPI backend (Render)  ──►  PostgreSQL (Supabase)   users, history, reports, share metadata
        │
        └────────────────────►  Private object storage   encrypted files for sharing
```

- **Frontend** only displays data and sends requests; it holds no secrets and never talks to the database.
- **Backend** performs all cryptography (Argon2id, AES-256-GCM), image processing, authorization and persistence.
- **Database** stores records and metadata only — never plaintext messages, passwords or keys, and never large files.
- **Object storage** holds encrypted files for sharing (Render's disk is not permanent).

## 2. Frontend structure (`frontend/src`)

| Folder | Purpose |
|---|---|
| `pages/` | One file per screen (Landing, Login, Register, Dashboard, TextEncryption, Steganography, ImageEncryption, SecureSharing, SharedAccess, SecurityAnalyzer, ActivityHistory, Settings) |
| `components/ui/` | Reusable building blocks: Button, Card, Input/Textarea/Select/PasswordInput, Alert/Badge/ProgressBar/EmptyState, Tabs, Dropzone, Logo/PageHeader/StatCard |
| `components/layout/` | Sidebar, Topbar, navigation list |
| `layouts/` | `AppLayout` (authenticated shell), `AuthLayout` (login/register) |
| `context/` | `AuthContext` (session), `ToastContext` (notifications) |
| `services/` | `api.ts` (Axios client + JWT), `endpoints.ts` (every backend call) |
| `hooks/` | `useCopy`, `useImageFile`, `useBlobUrl` |
| `utils/` | formatting, error messages, steganography capacity maths, password strength |
| `types/` | TypeScript types for the API contract |

## 3. Design system

- **Two page themes:** the dashboard uses a dark navy page with purple/indigo glow; every feature page uses a light lavender page with breadcrumbs and decorative leaves. `AppLayout` picks the theme from the route and shares it through `LayoutThemeContext`, so headers, tabs and the top bar adapt automatically.
- **Sidebar:** always dark navy, with the logo emblem, navigation, and a user card with logout.
- **Cards:** white content cards (`card-light`); translucent **glass** cards on the dark dashboard (stat tiles, quick actions); tinted **result panels** (green for success, amber for warnings) for outputs.
- **Illustrations:** original SVGs in `components/illustrations/` (shield + padlock hero, layered lock promo, logo emblem, leaves).
- **Primary action:** purple→indigo gradient button. Secondary buttons are white with a purple border (for use on lavender cards).
- **Typography:** Space Grotesk (headings), Inter (text), JetBrains Mono (hashes and ciphertext).
- **Shape and depth:** rounded-2xl cards, soft shadows, purple glow for emphasis.
- **Motion:** Framer Motion page transitions, animated tab pill, toast animations, scroll reveals on the landing page.
- **Colors/tokens** are defined once in `tailwind.config.js` and reused everywhere.

## 4. Navigation

Public: `/` (landing), `/login`, `/register`, `/share/:token`.
Protected (redirects to `/login` when signed out): `/dashboard`, `/text-encryption`, `/steganography`, `/image-encryption`, `/sharing`, `/analyzer`, `/history`, `/settings`.

## 5. API contract used by the frontend

All paths are relative to `VITE_API_BASE_URL`. Errors use FastAPI's `{"detail": "message"}`.

| Method & path | Request | Response |
|---|---|---|
| `POST /api/auth/register` | JSON `{username, email, password}` | 201 user |
| `POST /api/auth/login` | JSON `{email, password}` | `{access_token, token_type, user?}` |
| `GET /api/auth/me` | – | `{id, email, username, created_at}` |
| `POST /api/encryption/text/encrypt` | JSON `{plaintext (max 5000 chars), password}` | `{ciphertext}` |
| `POST /api/encryption/text/decrypt` | JSON `{ciphertext, password}` | `{plaintext}` |
| `POST /api/steganography/hide` | multipart `image` (PNG), `message`, `password` | PNG file (`Content-Disposition` filename) |
| `POST /api/steganography/extract` | multipart `image`, `password` | `{message}` |
| `POST /api/encryption/image/encrypt` | multipart `file`, `password` | `.cvault` file |
| `POST /api/encryption/image/decrypt` | multipart `file`, `password` | original image bytes |
| `POST /api/sharing/create` | multipart `file`, `expiry` (`1h`/`24h`/`7d`), `one_time`, `max_access?`, `password?` | `SharedLink` (see `types/index.ts`) |
| `POST /api/sharing/access` | JSON `{token, password?}` | file bytes |
| `DELETE /api/sharing/{id}` | – | 204/JSON |
| `POST /api/analyzer/scan` | multipart `image`, `trusted_hash?` | `ScanReport` |
| `GET /api/history` | query `q`, `category` (`text`/`image`/`sharing`/`analysis`), `status` (`success`/`failed`) | `ActivityItem[]` |
| `GET /api/dashboard/stats` | – | `DashboardStats` |
| `GET /health` | – | `{status}` |

**Steganography capacity assumption** (`utils/stego.ts`, must match Phase 4): 1 bit per R/G/B channel (3 bits per pixel); payload overhead = magic 4 + version 1 + length 4 + salt 16 + nonce 12 + GCM tag 16 = 53 bytes.

## 6. Phase 1 notes

- **UI preview mode** (`VITE_UI_PREVIEW=true`) exists only so the interface can be reviewed without a backend. It does not fake data: statistics show "—" and actions show a "cannot reach the API" error. Set it to `false` once Phase 2 is running.
- Image previews, dimensions, file size, capacity indicator, QR codes, password-strength meter and report download are client-side and work now.
- Everything that encrypts, decodes, stores or analyzes is performed by the backend and is wired to the endpoints above.


---
## Implementation status (final)
All eight phases are implemented: UI, backend/auth/database, crypto, steganography, image encryption, sharing, analyzer, and integration with tests.
The authoritative API reference is [API_DOCUMENTATION.md](API_DOCUMENTATION.md); deployment is in [DEPLOYMENT.md](DEPLOYMENT.md).
Where earlier sections describe endpoints as "planned" or "Phase N", treat them as implemented.
