import re
import requests
from typing import List, Dict, Any, Tuple , Optional
from app.core.config import settings
from app.services.vector_service import vector_store

def generate_rag_answer(messages: List[Dict[str, Any]], user_id: Optional[str] = None) -> Tuple[str, List[Dict[str, Any]]]:
    """
    Multimodal RAG pipeline:
    1. Extract last user message and attachments.
    2. Run Vector Similarity Search over uploaded BTU documents.
    3. Construct grounded prompt with inline citations instruction.
    4. Call Gemini 3.8 / 2.5 Flash API for response.
    """
    last_user_msg = None
    for msg in reversed(messages):
        if msg.get("role") == "user":
            last_user_msg = msg
            break

    if not last_user_msg:
        return "No user question provided.", []

    query_text = last_user_msg.get("content", "")
    attachments = last_user_msg.get("attachments", [])
    user_lang = last_user_msg.get("language", "en")

    # Vector Retrieval
    retrieved_chunks = vector_store.search_similar(query_text, user_id=user_id, top_k=6)
    
    # Filter by relevance threshold
    filtered_chunks = [c for c in retrieved_chunks if c.get("similarity", 0) > 0.2]
    chunks_to_use = filtered_chunks if len(filtered_chunks) >= 3 else retrieved_chunks[:4]

    # Format context block & citations
    context_lines = []
    citations = []

    for idx, chunk in enumerate(chunks_to_use):
        c_num = idx + 1
        doc_name = chunk["document_name"]
        page = chunk.get("page")
        page_str = f" (page {page})" if page else ""
        context_lines.append(f"[Source {c_num}] {doc_name}{page_str}:\n{chunk['content']}")

        citations.append({
            "index": c_num,
            "document_name": doc_name,
            "page": page,
            "similarity": chunk["similarity"],
            "snippet": chunk["content"][:250]
        })

    context_block = "\n\n---\n\n".join(context_lines) if context_lines else "(No relevant document excerpts found)."

    # Prompt Instructions
    lang_instruction = (
        "Reply ENTIRELY in Hindi (Devanagari script). Keep technical terms (DBMS, OS, TCP/IP, RAG, BTU, BTech, etc.) in English."
        if user_lang == "hi"
        else "Reply in English."
    )

    system_prompt = f"""You are BTU SecondBrain, a helpful AI study assistant for Bikaner Technical University BTech students.

LANGUAGE RULE: {lang_instruction}

GROUNDING RULES:
- Prefer the provided sources from the student's uploaded BTU documents.
- Every key claim MUST end with an inline citation like [1], [2] matching the Source numbers below.
- Do NOT invent facts or formulas not supported by the sources.
- Be clear, structured, and exam-ready.

Sources:
{context_block}
"""

    if not settings.GEMINI_API_KEY or settings.GEMINI_API_KEY == "your_gemini_api_key_here":
        return "⚠️ Gemini API key is missing. Please set your real `GEMINI_API_KEY` in `backend/.env` file.", citations

    payload = {
        "contents": [
            {
                "role": "user",
                "parts": [{"text": f"{system_prompt}\n\nUser Question: {query_text}"}]
            }
        ]
    }

    configured_model = settings.GEMINI_MODEL.strip()
    if configured_model and not re.fullmatch(
        r"gemini-[A-Za-z0-9][A-Za-z0-9._-]*", configured_model
    ):
        print("[Gemini] Ignoring invalid GEMINI_MODEL; expected a model ID.")
        configured_model = ""

    models_to_try = list(
        dict.fromkeys(
            model
            for model in (configured_model, "gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite")
            if model
        )
    )
    last_err = ""

    for model_name in models_to_try:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={settings.GEMINI_API_KEY}"
        try:
            res = requests.post(url, json=payload, headers={"Content-Type": "application/json"}, timeout=60)
            if res.status_code == 200:
                data = res.json()
                answer = data.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "")
                return answer or "No response generated.", citations
            elif res.status_code == 400 and "unexpected model name format" in res.text:
                last_err = f"{model_name} returned 400: {res.text}"
                print(f"[Gemini] Invalid model name {model_name}; trying next fallback.")
                continue
            elif res.status_code in {404, 429, 500, 502, 503, 504}:
                last_err = f"{model_name} returned {res.status_code}: {res.text}"
                print(
                    f"[Gemini] {model_name} returned {res.status_code}; "
                    "trying next fallback."
                )
                continue
            else:
                return f"⚠️ Gemini API returned an error [{res.status_code}]: {res.text}", citations
        except Exception as e:
            print(f"[Gemini] {model_name} failed: {type(e).__name__}")
            last_err = type(e).__name__
            continue

    return f"⚠️ Gemini API Error: {last_err}", citations
