from pydantic import BaseModel, Field


class TextEncryptRequest(BaseModel):
    plaintext: str = Field(min_length=1, max_length=100_000)
    password: str = Field(min_length=8, max_length=128)


class TextDecryptRequest(BaseModel):
    ciphertext: str = Field(min_length=1, max_length=400_000)
    password: str = Field(min_length=1, max_length=128)


class CiphertextOut(BaseModel):
    ciphertext: str


class PlaintextOut(BaseModel):
    plaintext: str


class MessageOut(BaseModel):
    message: str
