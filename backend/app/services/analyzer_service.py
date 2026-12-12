"""Image security analysis.

What it really does (all computed from the uploaded file):
  * SHA-256 of the file, and comparison with a trusted hash if you give one (integrity check)
  * Metadata: EXIF tags, PNG text chunks, GPS presence
  * Data appended after the end of the image file (a classic hiding place)
  * The CipherVault signature at the start of the pixel LSBs (finds images made by this app's "Hide" tool)
  * LSB statistics per colour channel: share of 1-bits and a chi-square "pairs of values" test (Westfeld & Pfitzner)

What it CANNOT do (shown to the user in the report): it cannot prove an image is clean. LSB data from other tools,
small messages, or data hidden with smarter methods can pass every test here. Statistics only give hints, and
lossy formats (JPEG) are not suitable for LSB analysis.
"""

import hashlib
import math
import re
from io import BytesIO

import numpy as np
from PIL import ExifTags, Image

from app.core import crypto
from app.services.image_utils import open_image

MAX_META_VALUE = 200
MAX_META_ITEMS = 40
LOSSY = {"JPEG", "WEBP", "GIF"}

# ---- chi-square survival function (so we don't need SciPy) ----------------------------------------------
def _gammaincc(a: float, x: float) -> float:
    """Regularised upper incomplete gamma Q(a, x) (Numerical Recipes: series + continued fraction)."""
    if x <= 0:
        return 1.0
    if x < a + 1:
        ap, s, d = a, 1.0 / a, 1.0 / a
        for _ in range(500):
            ap += 1
            d *= x / ap
            s += d
            if abs(d) < abs(s) * 1e-14:
                break
        return max(0.0, 1.0 - s * math.exp(-x + a * math.log(x) - math.lgamma(a)))
    b, c, d = x + 1 - a, 1e300, 1.0 / (x + 1 - a)
    h = d
    for i in range(1, 500):
        an = -i * (i - a)
        b += 2
        d = an * d + b
        d = 1e-300 if abs(d) < 1e-300 else d
        c = b + an / c
        c = 1e-300 if abs(c) < 1e-300 else c
        d = 1.0 / d
        delta = d * c
        h *= delta
        if abs(delta - 1) < 1e-14:
            break
    return min(1.0, math.exp(-x + a * math.log(x) - math.lgamma(a)) * h)


def chi_square_p(chi2: float, dof: int) -> float:
    return _gammaincc(dof / 2.0, chi2 / 2.0) if dof > 0 else 1.0


def pairs_of_values_p(channel: np.ndarray) -> float | None:
    """p-value of the pairs-of-values test. Close to 1.0 means the counts of 2k and 2k+1 are suspiciously equal,
    which is what random LSB embedding does. Natural images usually give a value close to 0."""
    hist = np.bincount(channel.reshape(-1), minlength=256).astype(float)
    even, odd = hist[0::2], hist[1::2]
    expected = (even + odd) / 2.0
    mask = expected >= 5  # the test needs enough samples per bin
    if mask.sum() < 8:
        return None
    chi2 = float((((even[mask] - expected[mask]) ** 2) / expected[mask]).sum())
    return chi_square_p(chi2, int(mask.sum()) - 1)


# ---- metadata -----------------------------------------------------------------------------------------
def _clean(value) -> str:
    if isinstance(value, bytes):
        return f"<{len(value)} bytes>"
    text = re.sub(r"[\x00-\x1f\x7f]", " ", str(value)).strip()
    return text[:MAX_META_VALUE] + ("…" if len(text) > MAX_META_VALUE else "")


def extract_metadata(img: Image.Image) -> tuple[dict[str, str], bool, int]:
    """Returns (metadata, has_gps, biggest text chunk size)."""
    meta: dict[str, str] = {}
    has_gps = False
    try:
        exif = img.getexif()
        for tag_id, value in exif.items():
            if tag_id == 0x8825:  # GPS info block
                has_gps = True
                continue
            if tag_id in (0x927C, 0x9286):  # MakerNote / UserComment: may be large binary
                value = value if isinstance(value, str) else f"<{len(value)} bytes>"
            name = ExifTags.TAGS.get(tag_id, f"Tag {tag_id}")
            meta[name] = _clean(value)
        if exif.get_ifd(0x8825):
            has_gps = True
        for tag_id, value in exif.get_ifd(0x8769).items():  # Exif sub-block (camera settings, dates)
            meta[ExifTags.TAGS.get(tag_id, f"Tag {tag_id}")] = _clean(value)
    except Exception:
        pass
    biggest_text = 0
    for k, v in (img.info or {}).items():
        if k in ("exif", "icc_profile", "transparency", "gamma", "dpi", "interlace", "progressive", "progression", "jfif", "jfif_version", "jfif_unit", "jfif_density", "adobe", "adobe_transform", "background", "duration", "loop", "version", "extension", "timestamp", "srgb", "aspect"):
            continue
        if isinstance(v, (str, bytes)):
            biggest_text = max(biggest_text, len(v))
            meta[f"Text: {k}"] = _clean(v)
    return dict(list(meta.items())[:MAX_META_ITEMS]), has_gps, biggest_text


def trailing_bytes(data: bytes, fmt: str) -> int:
    """Number of bytes after the official end of the image (PNG IEND chunk / JPEG EOI marker)."""
    if fmt == "PNG":
        i = data.rfind(b"IEND")
        return max(0, len(data) - (i + 8)) if i != -1 else 0
    if fmt == "JPEG":
        i = data.rfind(b"\xff\xd9")
        return max(0, len(data) - (i + 2)) if i != -1 else 0
    return 0


# ---- main -------------------------------------------------------------------------------------------------
LIMITATIONS = (
    "This scan looks for known signs only. It cannot prove that an image is free of hidden data: small messages, "
    "other hiding tools and advanced methods can pass every check here, and results on JPEG/WebP/GIF files are limited."
)


def analyze(data: bytes, file_name: str, trusted_hash: str | None) -> dict:
    img = open_image(data)
    fmt = img.format or "UNKNOWN"
    w, h = img.size
    sha = hashlib.sha256(data).hexdigest()
    metadata, has_gps, biggest_text = extract_metadata(img)

    indicators: list[dict] = []

    def add(name: str, severity: str, description: str):
        indicators.append({"name": name, "severity": severity, "description": description})

    # integrity
    if trusted_hash:
        status = "verified" if sha == trusted_hash.lower() else "mismatch"
        if status == "mismatch":
            add("Hash mismatch", "high", "The SHA-256 of this file differs from the trusted hash you provided. The file was changed or is a different file.")
    else:
        status = "no_reference"

    # extension vs real content
    ext = file_name.rsplit(".", 1)[-1].lower() if "." in file_name else ""
    expected = {"png": "PNG", "jpg": "JPEG", "jpeg": "JPEG", "gif": "GIF", "webp": "WEBP", "bmp": "BMP"}.get(ext)
    if expected and expected != fmt:
        add("File type mismatch", "low", f"The file name says .{ext} but the content is {fmt}.")

    # appended data
    extra = trailing_bytes(data, fmt)
    if extra > 0:
        add("Data after end of image", "high" if extra > 64 else "medium", f"{extra} bytes follow the end of the image data. Viewers ignore them, which makes this a common place to hide files.")

    if biggest_text > 1024:
        add("Large text chunk", "medium", f"An embedded text field holds {biggest_text} bytes, much more than normal descriptive metadata.")
    if has_gps:
        add("GPS location in metadata", "info", "The image contains GPS coordinates. Sharing it reveals where it was taken.")
    if metadata and not has_gps and any(k in metadata for k in ("Make", "Model", "Software", "DateTime")):
        add("Camera/software metadata", "info", "EXIF data such as device model or edit date is present.")

    # LSB analysis (pixel level)
    lsb: list[dict] = []
    if fmt in LOSSY:
        add("LSB analysis limited", "info", f"{fmt} uses lossy or palette compression, so LSB statistics are not meaningful for this format.")
    else:
        arr = np.array(img.convert("RGB"), dtype=np.uint8)
        channels = [("Red", arr[..., 0]), ("Green", arr[..., 1]), ("Blue", arr[..., 2])]
        high_p = 0
        for name, ch in channels:
            ratio = float((ch & 1).mean())
            p = pairs_of_values_p(ch)
            lsb.append({"channel": name, "ones_ratio": round(ratio, 4), "chi_square_p_value": round(p, 4) if p is not None else 0.0})
            if p is not None and p > 0.95:
                high_p += 1
        if high_p >= 2:
            add("LSB pairs-of-values anomaly", "medium", f"In {high_p} of 3 colour channels the counts of neighbouring values are unusually balanced (chi-square p > 0.95). Random LSB embedding produces this pattern; some synthetic images do too.")

        # CipherVault's own signature, at the very start of the LSB stream
        flat = arr.reshape(-1)
        if flat.size >= 72:
            head = np.packbits(flat[:72] & 1).tobytes()
            if head[:4] == crypto.MAGIC_STEGO and head[4] == crypto.VERSION:
                add("CipherVault hidden-data signature", "high", "The pixel LSBs start with the signature of a CipherVault hidden message. Use Extract with the password to read it.")

    high = any(i["severity"] in ("medium", "high") and i["name"] != "Hash mismatch" for i in indicators)
    verdict = "possible_hidden_data" if high else "no_indicators"
    if verdict == "possible_hidden_data":
        summary = "Some indicators suggest this image may contain hidden data. " + LIMITATIONS
    else:
        summary = "No known indicators of hidden data were found. " + LIMITATIONS
    return {
        "file_name": file_name,
        "format": fmt,
        "size_bytes": len(data),
        "width": w,
        "height": h,
        "mode": img.mode,
        "sha256": sha,
        "metadata": metadata,
        "integrity": {"status": status, "trusted_hash": trusted_hash.lower() if trusted_hash else None},
        "lsb_analysis": lsb,
        "indicators": indicators,
        "verdict": verdict,
        "summary": summary,
    }
