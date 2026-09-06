from fastapi import APIRouter, HTTPException, Depends
from app.schemas.chat import ChatRequest, ChatResponse
from app.services.rag_service import generate_rag_answer

router = APIRouter()

@router.post("", response_model=ChatResponse)
@router.post("/", response_model=ChatResponse)
async def chat_rag_endpoint(request: ChatRequest):
    """
    RAG Chat Endpoint: Receives conversation history and returns grounded AI response with citations.
    """
    try:
        messages_dict = [m.model_dump() for m in request.messages]
        answer, citations = generate_rag_answer(messages_dict)
        return ChatResponse(answer=answer, citations=citations)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
