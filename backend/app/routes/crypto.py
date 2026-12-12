from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile

from app.core.errors import OperationError
from app.dependencies import CurrentUser, DbSession, kdf_rate_limit
from app.schemas.crypto import CiphertextOut, MessageOut, PlaintextOut, TextDecryptRequest, TextEncryptRequest
from app.services import activity_service as log
from app.services import image_crypto_service, stego_service, text_service
from app.utils.files import safe_file_name
from app.utils.uploads import attachment_headers, read_upload

limited = [Depends(kdf_rate_limit)]
text_router = APIRouter(prefix="/api/encryption/text", tags=["Text encryption"], dependencies=limited)
image_router = APIRouter(prefix="/api/encryption/image", tags=["Image encryption"], dependencies=limited)
stego_router = APIRouter(prefix="/api/steganography", tags=["Steganography"], dependencies=limited)

PasswordForm = Annotated[str, Form(min_length=1, max_length=128)]


def _fail(exc: OperationError) -> HTTPException:
    return HTTPException(exc.status_code, exc.message)


# ---- Text -------------------------------------------------------------------
@text_router.post("/encrypt", response_model=CiphertextOut)
def encrypt_text(payload: TextEncryptRequest, user: CurrentUser, db: DbSession):
    result = text_service.encrypt_text(payload.plaintext, payload.password)
    log.log_text_operation(db, user.id, "text_encrypt", "success", f"{len(payload.plaintext)} characters")  # never the text itself
    return {"ciphertext": result}


@text_router.post("/decrypt", response_model=PlaintextOut)
def decrypt_text(payload: TextDecryptRequest, user: CurrentUser, db: DbSession):
    try:
        result = text_service.decrypt_text(payload.ciphertext, payload.password)
    except OperationError as exc:
        log.log_text_operation(db, user.id, "text_decrypt", "failed", "Wrong password or invalid ciphertext")
        raise _fail(exc) from None
    log.log_text_operation(db, user.id, "text_decrypt", "success", f"{len(result)} characters")
    return {"plaintext": result}


# ---- Steganography ----------------------------------------------------------
@stego_router.post("/hide")
def hide(
    user: CurrentUser,
    db: DbSession,
    image: Annotated[UploadFile, File()],
    message: Annotated[str, Form(min_length=1, max_length=1_000_000)],
    password: Annotated[str, Form(min_length=8, max_length=128)],
):
    name = safe_file_name(image.filename) or "image.png"
    data = read_upload(image, label="image")
    try:
        out = stego_service.hide_message(data, message, password)
    except OperationError as exc:
        log.log_image_operation(db, user.id, "image_encode", "failed", name, len(data), exc.message[:120])
        raise _fail(exc) from None
    out_name = f"{name.rsplit('.', 1)[0]}_stego.png"
    log.log_image_operation(db, user.id, "image_encode", "success", name, len(data), f"{len(message.encode())} bytes hidden")
    return Response(out, media_type="image/png", headers=attachment_headers(out_name))


@stego_router.post("/extract", response_model=MessageOut)
def extract(user: CurrentUser, db: DbSession, image: Annotated[UploadFile, File()], password: PasswordForm):
    name = safe_file_name(image.filename) or "image.png"
    data = read_upload(image, label="image")
    try:
        message = stego_service.extract_message(data, password)
    except OperationError as exc:
        log.log_image_operation(db, user.id, "image_extract", "failed", name, len(data), exc.message[:120])
        raise _fail(exc) from None
    log.log_image_operation(db, user.id, "image_extract", "success", name, len(data), f"{len(message.encode())} bytes extracted")
    return {"message": message}


# ---- Whole-image encryption -------------------------------------------------
@image_router.post("/encrypt")
def encrypt_image(user: CurrentUser, db: DbSession, file: Annotated[UploadFile, File()], password: Annotated[str, Form(min_length=8, max_length=128)]):
    name = safe_file_name(file.filename) or "image"
    data = read_upload(file, label="image")
    try:
        blob, out_name = image_crypto_service.encrypt_image(data, name, password)
    except OperationError as exc:
        log.log_image_operation(db, user.id, "image_encrypt", "failed", name, len(data), exc.message[:120])
        raise _fail(exc) from None
    log.log_image_operation(db, user.id, "image_encrypt", "success", name, len(data), "AES-256-GCM")
    return Response(blob, media_type="application/octet-stream", headers=attachment_headers(out_name))


@image_router.post("/decrypt")
def decrypt_image(user: CurrentUser, db: DbSession, file: Annotated[UploadFile, File()], password: PasswordForm):
    name = safe_file_name(file.filename) or "file.cvault"
    blob = read_upload(file, label="file")
    try:
        data, out_name, mime = image_crypto_service.decrypt_image(blob, password)
    except OperationError as exc:
        log.log_image_operation(db, user.id, "image_decrypt", "failed", name, len(blob), exc.message[:120])
        raise _fail(exc) from None
    log.log_image_operation(db, user.id, "image_decrypt", "success", name, len(blob), "AES-256-GCM")
    return Response(data, media_type=mime, headers=attachment_headers(out_name))
