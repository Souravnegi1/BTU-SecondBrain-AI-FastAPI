from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

class DocumentChunk(BaseModel):
    id: str
    document_id: str
    document_name: str
    page: Optional[int] = None
    chunk_index: int
    content: str

class DocumentInfo(BaseModel):
    id: str
    name: str
    size_bytes: int
    page_count: int
    chunk_count: int
    created_at: str

class DocumentListResponse(BaseModel):
    documents: List[DocumentInfo]
