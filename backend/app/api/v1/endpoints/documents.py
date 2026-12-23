import uuid
from datetime import datetime
from fastapi import APIRouter, UploadFile, File, HTTPException , Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from supabase_auth.errors import AuthApiError
from typing import List
from app.services.pdf_service import extract_pdf_chunks
from app.services.vision_service import describe_image
from app.services.vector_service import vector_store
from app.services.db_service import db_service
from app.schemas.document import DocumentInfo

router = APIRouter()
bearer_scheme = HTTPBearer()

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
):
    if db_service.client is None:
        raise HTTPException(status_code=503, detail="Supabase is not configured")

    try:
        result = db_service.client.auth.get_user(credentials.credentials)
    except AuthApiError as exc:
        raise HTTPException(
            status_code=401, detail="Invalid or expired access token"
        ) from exc

    if result.user is None:
        raise HTTPException(status_code=401, detail="Invalid access token")

    return result.user

ALLOWED_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp"}

@router.post("/upload")
async def upload_document(
    file: UploadFile = File(...),
    user=Depends(get_current_user),
):
    """
    Upload PDF or Image (handwritten notes, diagrams, whiteboard photos).
    PDFs are semantically chunked. Images are processed via Gemini Vision API.
    """
    filename_lower = file.filename.lower()
    is_pdf = filename_lower.endswith(".pdf")
    is_image = any(filename_lower.endswith(ext) for ext in ALLOWED_IMAGE_EXTS)

    if not is_pdf and not is_image:
        raise HTTPException(status_code=400, detail="Only PDF and Image files (.jpg, .jpeg, .png, .webp) are supported.")

    try:
        content = await file.read()
        doc_id = str(uuid.uuid4())

        if is_pdf:
            page_count, chunks = extract_pdf_chunks(content, file.filename)
        else:
            mime = file.content_type or "image/jpeg"
            vision_desc = describe_image(content, mime_type=mime)
            page_count = 1
            chunks = [{
                "page": 1,
                "chunk_index": 0,
                "content": vision_desc,
                "document_name": file.filename
            }]

        chunk_count = vector_store.add_chunks(doc_id, file.filename, chunks)

        doc_info = {
            "id": doc_id,
            "name": file.filename,
            "size_bytes": len(content),
            "page_count": page_count,
            "chunk_count": chunk_count,
            "created_at": datetime.now().isoformat(),
            "user_id": str(user.id),
        }
        vector_store.documents_meta[doc_id] = doc_info
        
        # Persist to Supabase PostgreSQL database
        db_service.save_document(doc_info)

        return {"message": "Document ingested successfully", "document": doc_info}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to process file: {str(e)}")

@router.get("", response_model=List[DocumentInfo])
@router.get("/", response_model=List[DocumentInfo])
async def list_documents(user=Depends(get_current_user)):
    """List only the current user's documents."""
    user_id = str(user.id)
    db_docs = db_service.fetch_documents(user_id)

    if db_docs:
        return db_docs

    return [
        doc
        for doc in vector_store.list_documents()
        if doc.get("user_id") == user_id
    ]