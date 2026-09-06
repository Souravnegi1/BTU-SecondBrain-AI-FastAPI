from pydantic import BaseModel, Field
from typing import List, Optional

class Attachment(BaseModel):
    url: Optional[str] = None
    mimeType: Optional[str] = "image/jpeg"
    data: Optional[str] = None # Base64 if direct upload

class ChatMessagePayload(BaseModel):
    role: str # "user" or "assistant"
    content: str
    attachments: Optional[List[Attachment]] = None
    language: Optional[str] = "en"

class ChatRequest(BaseModel):
    messages: List[ChatMessagePayload]

class Citation(BaseModel):
    index: int
    document_name: str
    page: Optional[int] = None
    similarity: float
    snippet: str

class ChatResponse(BaseModel):
    answer: str
    citations: List[Citation] = []
