"""A small in-memory sliding-window rate limiter.

Good enough for one server process (the free Render tier). If you run several instances,
move this to Redis — the counters here are not shared between processes.
"""

import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request, status

from app.core.config import get_settings

_hits: dict[str, deque] = defaultdict(deque)
_lock = threading.Lock()


def reset_rate_limits() -> None:
    with _lock:
        _hits.clear()


def client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def check_rate_limit(key: str, limit: int, window_seconds: int) -> None:
    if not get_settings().RATE_LIMIT_ENABLED:
        return
    now = time.monotonic()
    with _lock:
        q = _hits[key]
        while q and q[0] <= now - window_seconds:
            q.popleft()
        if len(q) >= limit:
            retry = int(window_seconds - (now - q[0])) + 1
            raise HTTPException(
                status.HTTP_429_TOO_MANY_REQUESTS,
                "Too many requests. Please wait a moment and try again.",
                headers={"Retry-After": str(retry)},
            )
        q.append(now)


def limit_by_ip(name: str, limit: int, window_seconds: int):
    """FastAPI dependency: at most `limit` calls per `window_seconds` from one IP address."""

    def dependency(request: Request) -> None:
        check_rate_limit(f"{name}:{client_ip(request)}", limit, window_seconds)

    return dependency
