import re

_CONTROL_CHARS = re.compile(r"[\x00-\x1f\x7f]")


def safe_file_name(name: str | None, max_length: int = 255) -> str | None:
    """Reduce an uploaded file name to a harmless display string.

    Keeps only the last path component, removes control characters and limits the length.
    Used for history/report records — never to build file-system paths.
    """
    if not name:
        return None
    base = name.replace("\\", "/").split("/")[-1]
    base = _CONTROL_CHARS.sub("", base).strip()
    return base[:max_length] or None
