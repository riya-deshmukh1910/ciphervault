# CipherVault API

Base URL (local): `http://localhost:8000` · Interactive docs (development only): `/docs`
Errors always look like `{"detail": "readable message"}`. Protected routes need `Authorization: Bearer <access_token>`.
Rate limits answer `429` with a `Retry-After` header. Uploads are limited to `MAX_UPLOAD_MB` (default 10 MB) → `413`.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/health` | no | Liveness + database check (503 if DB down) |
| POST | `/api/auth/register` | no | `{username,email,password}` → 201 user. 409 if email/username taken |
| POST | `/api/auth/login` | no | `{email,password}` → `{access_token,token_type,user}` |
| GET | `/api/auth/me` | yes | Current user |
| GET | `/api/dashboard/stats` | yes | Counts computed from your own records |
| GET | `/api/history?q=&category=&status=` | yes | Your activity (category: text/image/sharing/analysis) |
| POST | `/api/encryption/text/encrypt` | yes | `{plaintext,password(≥8)}` → `{ciphertext}` |
| POST | `/api/encryption/text/decrypt` | yes | `{ciphertext,password}` → `{plaintext}` (400 if wrong password/tampered) |
| POST | `/api/steganography/hide` | yes | multipart `image`(PNG) `message` `password(≥8)` → PNG file |
| POST | `/api/steganography/extract` | yes | multipart `image` `password` → `{message}` |
| POST | `/api/encryption/image/encrypt` | yes | multipart `file`(png/jpg/gif/webp/bmp) `password(≥8)` → `.cvault` file |
| POST | `/api/encryption/image/decrypt` | yes | multipart `file`(.cvault) `password` → original image |
| POST | `/api/sharing/create` | yes | multipart `file` `expiry`(1h/24h/7d) `one_time` `max_access?` `password?` → 201 link (token shown **once**) |
| GET | `/api/sharing` | yes | Your links with status (active/used/expired/revoked); no tokens |
| POST | `/api/sharing/access` | **no** | `{token,password?}` → file. 404 unknown · 403 password · 410 expired/revoked/used up |
| DELETE | `/api/sharing/{id}` | yes | Revoke (owner only) and delete stored bytes |
| POST | `/api/analyzer/scan` | yes | multipart `image` `trusted_hash?` → report (saved to your history) |

## Crypto formats
- **Key**: Argon2id (64 MiB, 3 passes, 4 lanes, random 16-byte salt) → 32 bytes. **Cipher**: AES-256-GCM, random 12-byte nonce, 16-byte tag.
- Container: `magic(4) | version(1) | salt(16) | nonce(12) | ciphertext+tag`; magic+version are authenticated (GCM associated data). Magics: `CVTX` text, `CVLT` image file, `CVST` steganography.
- **Steganography**: payload `CVST|ver|length(4)|salt|nonce|ciphertext+tag` written into the least-significant bit of R,G,B of each pixel, in order. Capacity = width×height×3 bits; overhead 53 bytes. Alpha channel untouched; output is lossless PNG.
- **.cvault** plaintext = `name_length(2) | file name | file bytes` (the name is hidden too).
- **Shared files** are additionally encrypted at rest (AES-256-GCM, server key) before going to private storage; tokens are 256-bit random, only their SHA-256 is stored.

## Dashboard rules
Only successful operations count. `links_active` excludes revoked, expired and used-up links. `daily_activity` = last 7 days (UTC).
