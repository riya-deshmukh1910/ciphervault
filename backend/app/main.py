"""CipherVault API entry point.

Run locally:   uvicorn app.main:app --reload
"""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.routes import activity, analyzer, auth, crypto, sharing

settings = get_settings()

app = FastAPI(
    title="CipherVault API",
    version="1.0.0",
    description="Encrypt It. Hide It. Protect It.",
    # Interactive docs are handy in development but are hidden in production.
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None,
    openapi_url=None if settings.is_production else "/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=False,  # we use an Authorization header, not cookies
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
    expose_headers=["Content-Disposition"],  # lets the browser read download file names
)


@app.middleware("http")
async def limit_request_size(request: Request, call_next):
    """Refuse oversized uploads early, from the Content-Length header, before reading the body."""
    declared = request.headers.get("content-length")
    if declared and declared.isdigit() and int(declared) > settings.max_upload_bytes + 1024 * 1024:
        return JSONResponse(status_code=413, content={"detail": f"Request too large (maximum {settings.MAX_UPLOAD_MB} MB)."})
    return await call_next(request)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    response.headers.setdefault("Cache-Control", "no-store")
    return response


@app.exception_handler(RequestValidationError)
async def validation_error_handler(_: Request, exc: RequestValidationError):
    """Turn Pydantic's list of errors into one readable sentence the frontend can show."""
    messages: list[str] = []
    for err in exc.errors():
        field = str(err["loc"][-1]) if err.get("loc") else "input"
        msg = str(err.get("msg", "Invalid value")).removeprefix("Value error, ")
        messages.append(msg if msg[:1].isupper() and field in msg.lower() else f"{field}: {msg}")
    return JSONResponse(status_code=422, content={"detail": "; ".join(messages) or "Invalid request."})


@app.get("/health", tags=["System"])
def health():
    """Used by Render's health check. Also confirms the database answers."""
    try:
        with SessionLocal() as db:
            db.execute(text("SELECT 1"))
    except Exception:
        return JSONResponse(status_code=503, content={"status": "unavailable", "database": "down"})
    return {"status": "ok", "database": "up"}


app.include_router(auth.router)
app.include_router(activity.history_router)
app.include_router(activity.dashboard_router)
app.include_router(crypto.text_router)
app.include_router(crypto.stego_router)
app.include_router(crypto.image_router)
app.include_router(sharing.router)
app.include_router(analyzer.router)
