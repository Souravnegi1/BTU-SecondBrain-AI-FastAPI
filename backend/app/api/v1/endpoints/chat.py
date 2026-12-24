from fastapi import APIRouter, HTTPException , Depends
from app.schemas.chat import ChatRequest, ChatResponse
from app.services.rag_service import generate_rag_answer
from app.services.db_service import db_service
from app.core.auth import get_current_user

router = APIRouter()


@router.post("", response_model=ChatResponse)
@router.post("/", response_model=ChatResponse)
async def chat_rag_endpoint(request: ChatRequest, user=Depends(get_current_user)):
    """
    RAG Chat Endpoint: Receives conversation history, returns grounded AI response with citations,
    and persists chat messages into Supabase PostgreSQL.
    """
    try:
        messages_dict = [m.model_dump() for m in request.messages]
        
        # Save user question to Supabase PostgreSQL database
        last_user_content = next((m.get("content") for m in reversed(messages_dict) if m.get("role") == "user"), None)
        if last_user_content:
            db_service.save_chat_message("user", last_user_content, user_id=user.id)

        answer, citations = generate_rag_answer(messages_dict, user_id=user.id)
        
        # Save assistant RAG answer with citations to Supabase PostgreSQL database
        db_service.save_chat_message("assistant", answer, citations, user_id=user.id)

        return ChatResponse(answer=answer, citations=citations)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
@router.get("/history")
async def get_chat_history(user=Depends(get_current_user)):
    """Fetch logged-in user's chat history from Supabase PostgreSQL."""
    return db_service.fetch_chat_messages(user_id=user.id)
