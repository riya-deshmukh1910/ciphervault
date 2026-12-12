"""Opening images safely with Pillow."""

from io import BytesIO

from PIL import Image, UnidentifiedImageError

from app.core.config import get_settings
from app.core.errors import OperationError

ALLOWED_FORMATS = {"PNG", "JPEG", "GIF", "WEBP", "BMP"}
MIME = {"PNG": "image/png", "JPEG": "image/jpeg", "GIF": "image/gif", "WEBP": "image/webp", "BMP": "image/bmp"}


def open_image(data: bytes, allowed: set[str] | None = None) -> Image.Image:
    """Open image bytes. The real format is detected from the content, never from the file name."""
    Image.MAX_IMAGE_PIXELS = get_settings().MAX_IMAGE_PIXELS
    allowed = allowed or ALLOWED_FORMATS
    try:
        img = Image.open(BytesIO(data))
        fmt = img.format
        if fmt not in allowed:
            raise OperationError("Unsupported image type. Allowed: " + ", ".join(sorted(allowed)) + ".")
        w, h = img.size
        if w * h > get_settings().MAX_IMAGE_PIXELS:
            raise OperationError("That image has too many pixels. Please use a smaller image.")
        img.load()  # decode fully now so corrupt files fail here
        return img
    except OperationError:
        raise
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError, SyntaxError):
        raise OperationError("That file is not a valid image.") from None
