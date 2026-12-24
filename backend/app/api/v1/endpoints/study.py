import json
import requests
from fastapi import APIRouter, HTTPException , Depends
from app.core.config import settings
from app.schemas.study import QuizRequest, QuizResponse, StudyPlanRequest, StudyPlanResponse
from app.services.vector_service import vector_store
from app.core.auth import get_current_user
router = APIRouter()

@router.post("/quiz/generate", response_model=QuizResponse)
async def generate_quiz(request: QuizRequest, user=Depends(get_current_user)):
    """Generate 5-question multiple choice quiz using uploaded BTU documents."""
    topic = request.topic or "General Syllabus"
    
    retrieved = vector_store.search_similar(topic, user_id=user.id, top_k=6)
    context = "\n".join([f"- {c['document_name']}: {c['content'][:300]}" for c in retrieved]) if retrieved else "(No documents uploaded yet)."

    prompt = f"""Create a {request.num_questions}-question multiple-choice quiz for a BTU BTech student on topic: "{topic}".
Use the BTU material below:
{context}

Respond STRICTLY with valid JSON matching this schema, no markdown codeblocks:
{{
  "questions": [
    {{
      "q": "Question string",
      "options": ["Opt A", "Opt B", "Opt C", "Opt D"],
      "correct": 0,
      "explanation": "Why correct option is correct",
      "source": "Document name if applicable"
    }}
  ]
}}
"""

    if not settings.GEMINI_API_KEY:
        # Return fallback mock quiz if no key configured
        return QuizResponse(questions=[
            {
                "q": "What is the primary role of an Operating System?",
                "options": ["Manage Hardware Resources", "Compile Code", "Design UI", "Database Backup"],
                "correct": 0,
                "explanation": "An OS acts as an intermediary between user application and computer hardware.",
                "source": "OS Unit 1"
            }
        ])

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
    res = requests.post(url, json={"contents": [{"parts": [{"text": prompt}]}]}, headers={"Content-Type": "application/json"})
    
    if res.status_code == 200:
        raw_text = res.json().get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "{}")
        # Clean markdown code block if present
        raw_text = raw_text.replace("```json", "").replace("```", "").strip()
        data = json.loads(raw_text)
        return QuizResponse(**data)
    else:
        raise HTTPException(status_code=500, detail=f"Gemini API error: {res.text}")

@router.post("/study-plan/generate", response_model=StudyPlanResponse)
async def generate_study_plan(request: StudyPlanRequest, user=Depends(get_current_user)):
    """Generate a multi-day exam preparation study plan."""
    topic = request.topic or "All BTU BTech Subjects"
    
    prompt = f"""Create a {request.days}-day exam preparation timetable for a BTU BTech student for topic: "{topic}".

Respond STRICTLY with valid JSON matching this schema, no markdown codeblocks:
{{
  "plan": [
    {{
      "day": 1,
      "title": "Day Title",
      "tasks": [
        {{"task": "Task 1 description", "minutes": 45}},
        {{"task": "Task 2 description", "minutes": 30}}
      ],
      "tip": "Quick revision tip for the day"
    }}
  ]
}}
"""

    if not settings.GEMINI_API_KEY:
        return StudyPlanResponse(plan=[
            {
                "day": 1,
                "title": "Core Concepts & Fundamentals",
                "tasks": [
                    {"task": "Review Unit 1 Definitions and Architecture", "minutes": 60},
                    {"task": "Practice 3 short numerical problems", "minutes": 45}
                ],
                "tip": "Draw diagrams twice to remember layout during exams."
            }
        ])

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
    res = requests.post(url, json={"contents": [{"parts": [{"text": prompt}]}]}, headers={"Content-Type": "application/json"})
    
    if res.status_code == 200:
        raw_text = res.json().get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "{}")
        raw_text = raw_text.replace("```json", "").replace("```", "").strip()
        data = json.loads(raw_text)
        return StudyPlanResponse(**data)
    else:
        raise HTTPException(status_code=500, detail=f"Gemini API error: {res.text}")
