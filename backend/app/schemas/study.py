from pydantic import BaseModel, Field
from typing import List, Optional

class QuizRequest(BaseModel):
    topic: Optional[str] = None
    num_questions: int = Field(default=5, ge=1, le=10)

class QuizQuestion(BaseModel):
    q: str
    options: List[str]
    correct: int
    explanation: str
    source: Optional[str] = None

class QuizResponse(BaseModel):
    questions: List[QuizQuestion]

class StudyTask(BaseModel):
    task: str
    minutes: int

class DayPlan(BaseModel):
    day: int
    title: str
    tasks: List[StudyTask]
    tip: str

class StudyPlanRequest(BaseModel):
    topic: Optional[str] = None
    days: int = Field(default=7, ge=1, le=30)

class StudyPlanResponse(BaseModel):
    plan: List[DayPlan]
