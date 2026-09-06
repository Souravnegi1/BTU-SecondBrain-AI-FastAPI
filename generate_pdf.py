import os
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, HRFlowable
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_JUSTIFY

pdf_filename = "BTU_SecondBrain_AI_Interview_Handbook.pdf"

doc = SimpleDocTemplate(
    pdf_filename,
    pagesize=letter,
    rightMargin=40, leftMargin=40,
    topMargin=40, bottomMargin=40
)

styles = getSampleStyleSheet()

# Custom Palette
PRIMARY = colors.HexColor("#0f172a") # Dark Slate
ACCENT = colors.HexColor("#2563eb") # Royal Blue
GOLD = colors.HexColor("#d97706") # Gold
TEXT_DARK = colors.HexColor("#1e293b")
BG_LIGHT = colors.HexColor("#f8fafc")
BORDER_COLOR = colors.HexColor("#e2e8f0")

# Custom Typography Styles
styles.add(ParagraphStyle('DocTitle', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=24, leading=28, textColor=PRIMARY, alignment=TA_CENTER))
styles.add(ParagraphStyle('DocSubTitle', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=13, leading=16, textColor=GOLD, alignment=TA_CENTER))
styles.add(ParagraphStyle('SectionHeading', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=16, leading=20, textColor=PRIMARY, spaceBefore=15, spaceAfter=8))
styles.add(ParagraphStyle('SubSectionHeading', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=12, leading=16, textColor=ACCENT, spaceBefore=10, spaceAfter=4))
styles.add(ParagraphStyle('CustomBody', parent=styles['Normal'], fontName='Helvetica', fontSize=10, leading=14, textColor=TEXT_DARK, alignment=TA_JUSTIFY))
styles.add(ParagraphStyle('BulletText', parent=styles['Normal'], fontName='Helvetica', fontSize=10, leading=14, textColor=TEXT_DARK))
styles.add(ParagraphStyle('QText', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=10.5, leading=14, textColor=PRIMARY))
styles.add(ParagraphStyle('AText', parent=styles['Normal'], fontName='Helvetica', fontSize=9.5, leading=13.5, textColor=TEXT_DARK))

story = []

# Title Banner
story.append(Paragraph("BTU SECOND BRAIN AI", styles['DocTitle']))
story.append(Spacer(1, 4))
story.append(Paragraph("Python Gen AI Engineer Project & Interview Handbook", styles['DocSubTitle']))
story.append(Spacer(1, 10))
story.append(HRFlowable(width="100%", thickness=2, color=ACCENT, spaceAfter=15))

# 1. Project Overview & Architecture
story.append(Paragraph("1. Project Architecture & Overview", styles['SectionHeading']))
story.append(Paragraph(
    "<b>BTU SecondBrain AI</b> is an enterprise-grade Multimodal RAG (Retrieval-Augmented Generation) application designed for BTech students at Bikaner Technical University. "
    "The system enables students to upload syllabus PDFs, handwritten lecture notes, diagrams, and whiteboard photos, and receive highly grounded, exam-ready answers with exact inline citations, voice overviews, interactive quizzes, and multi-day study plans.",
    styles['CustomBody']
))
story.append(Spacer(1, 8))

arch_data = [
    ["Component", "Technology / Framework", "Role & Description"],
    ["Backend API", "FastAPI (Python 3.11)", "High-performance async REST API with CORS and validation"],
    ["Vector Database", "Qdrant Vector DB", "Stores and searches 768-dim embeddings using Cosine Similarity"],
    ["Document Parser", "PyMuPDF (fitz)", "Fast page-by-page text extraction & ~600 token chunking"],
    ["Vision AI Service", "Gemini Flash Vision", "Transcribes handwritten notes, diagrams & whiteboard photos"],
    ["LLM Engine", "Gemini 3.6 Flash", "Generates grounded answers, inline citations, quizzes & study plans"],
    ["Schema Validation", "Pydantic v2 & Settings", "Strict JSON schema enforcement for zero-error responses"],
    ["Frontend UI", "React 18 + Vite + Tailwind", "Modern dark-themed UI with TTS Audio & Video Explainer"]
]

t_arch = Table(arch_data, colWidths=[110, 140, 270])
t_arch.setStyle(TableStyle([
    ('BACKGROUND', (0,0), (-1,0), PRIMARY),
    ('TEXTCOLOR', (0,0), (-1,0), colors.white),
    ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
    ('FONTSIZE', (0,0), (-1,0), 9),
    ('BOTTOMPADDING', (0,0), (-1,0), 6),
    ('GRID', (0,0), (-1,-1), 0.5, BORDER_COLOR),
    ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, BG_LIGHT]),
    ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
    ('FONTNAME', (0,1), (-1,-1), 'Helvetica'),
    ('FONTSIZE', (0,1), (-1,-1), 8.5),
]))
story.append(t_arch)
story.append(Spacer(1, 15))

# 2. Key Technical Features
story.append(Paragraph("2. Advanced RAG & Technical Features", styles['SectionHeading']))
features = [
    "<b>Multimodal Ingestion Pipeline:</b> Supports both text PDFs and image formats (.jpg, .png, .webp). Images are processed via Gemini Flash Vision API to extract verbatim transcriptions and visual element flowcharts before indexing.",
    "<b>Semantic Chunking with Overlap:</b> Documents are split into ~600 token (~2400 char) chunks with a 400 char overlap, ensuring sentence boundaries remain intact for context continuity.",
    "<b>Qdrant Vector Search:</b> Uses 768-dimensional embeddings generated via <code>gemini-embedding-001</code>. Top K chunks are retrieved using vector cosine similarity scoring.",
    "<b>Inline Citations & Anti-Hallucination Grounding:</b> The LLM prompt strictly enforces inline citations matching retrieved document sources, preventing hallucinations.",
    "<b>Pydantic Structured Outputs:</b> Quizzes and Study Plans use Pydantic models to guarantee valid JSON responses, preventing JSON parsing crashes."
]
for f in features:
    story.append(Paragraph(f"• {f}", styles['BulletText']))
    story.append(Spacer(1, 4))

story.append(Spacer(1, 10))

# 3. API Reference Table
story.append(Paragraph("3. Core API Endpoints Reference", styles['SectionHeading']))

api_data = [
    ["Method & Path", "Request Body", "Response Model", "Functionality"],
    ["POST /api/v1/chat", "ChatRequest (messages, attachments)", "ChatResponse (answer, citations)", "Runs RAG pipeline, retrieves vectors, returns answer + citations"],
    ["POST /api/v1/documents/upload", "UploadFile (PDF / Image)", "DocumentInfo", "Extracts text/vision, chunks, embeds, and indexes to Qdrant"],
    ["GET /api/v1/documents", "None", "List[DocumentInfo]", "Returns list of all uploaded BTU documents & metadata"],
    ["POST /api/v1/study/quiz/generate", "QuizRequest (topic, num_q)", "QuizResponse (questions)", "Generates 5-question MCQ quiz with answers & explanations"],
    ["POST /api/v1/study/study-plan/generate", "StudyPlanRequest (topic, days)", "StudyPlanResponse (plan)", "Generates multi-day structured exam preparation timetable"]
]

t_api = Table(api_data, colWidths=[130, 110, 110, 170])
t_api.setStyle(TableStyle([
    ('BACKGROUND', (0,0), (-1,0), ACCENT),
    ('TEXTCOLOR', (0,0), (-1,0), colors.white),
    ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
    ('FONTSIZE', (0,0), (-1,0), 8.5),
    ('BOTTOMPADDING', (0,0), (-1,0), 6),
    ('GRID', (0,0), (-1,-1), 0.5, BORDER_COLOR),
    ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, BG_LIGHT]),
    ('VALIGN', (0,0), (-1,-1), 'TOP'),
    ('FONTNAME', (0,1), (-1,-1), 'Helvetica'),
    ('FONTSIZE', (0,1), (-1,-1), 8),
]))
story.append(t_api)
story.append(PageBreak())

# 4. Top Interview Questions & Answers
story.append(Paragraph("4. Top 15 Gen AI Engineer Interview Q&A", styles['SectionHeading']))
story.append(Paragraph("Essential interview preparation questions covering RAG, Vectors, FastAPI, LLMs, and System Design.", styles['CustomBody']))
story.append(Spacer(1, 10))

qa_list = [
    (
        "Q1: Explain the end-to-end flow of your Multimodal RAG system.",
        "<b>Answer:</b> When a student uploads a PDF or note photo, PyMuPDF or Gemini Flash Vision extracts the content into ~600-token semantic chunks. Each chunk is converted into a 768-dimensional vector using <code>gemini-embedding-001</code> and stored in Qdrant Vector DB. When the student asks a question, the query is embedded, Qdrant searches top matching chunks using Cosine Similarity, and Gemini 3.6 Flash generates a grounded answer with inline citations [1], [2]."
    ),
    (
        "Q2: Why did you choose Qdrant Vector DB over a traditional Relational Database (SQL)?",
        "<b>Answer:</b> Relational databases excel at exact keyword matching, but fail at semantic similarity (understanding that 'OS deadlock' relates to 'resource starvation'). Qdrant is a specialized vector database designed to index and query high-dimensional vector spaces in milliseconds using HNSW (Hierarchical Navigable Small World) graphs and cosine similarity."
    ),
    (
        "Q3: What chunking strategy did you use and why?",
        "<b>Answer:</b> I implemented Semantic Sentence-Boundary Chunking with a max limit of ~600 tokens (~2400 characters) and a 400-character overlap. A 600-token size provides enough context for a complete academic concept without diluting vector specificity, while overlap prevents key sentences from being cut in half across adjacent chunks."
    ),
    (
        "Q4: How does your system handle Multimodal inputs like handwritten notes and diagrams?",
        "<b>Answer:</b> I built a dedicated <code>vision_service.py</code> using Gemini Flash Vision API. When an image (.jpg, .png, .webp) is uploaded, Vision AI transcribes text verbatim (including Hindi/Devanagari translation), describes diagram connections and labels, and generates a structured summary. This description is then embedded into Qdrant just like text."
    ),
    (
        "Q5: How do you guarantee valid JSON schemas for Quiz & Study Plan generation?",
        "<b>Answer:</b> Instead of relying on loose prompt text, I defined strict <code>Pydantic v2</code> schemas (<code>QuizResponse</code>, <code>StudyPlanResponse</code>) and passed JSON schema constraints to Gemini API. The response is validated against the Pydantic model before sending to the frontend, preventing JSON parse crashes."
    ),
    (
        "Q6: What vector dimension do you use, and how does Cosine Similarity work?",
        "<b>Answer:</b> I use 768-dimensional embeddings generated by <code>gemini-embedding-001</code>. Cosine Similarity measures the cosine of the angle between two multi-dimensional vectors in space (formula: <i>cos(θ) = (A · B) / (||A|| ||B||)</i>). A score of 1.0 means identical semantic meaning, while 0 means orthogonal/unrelated concepts."
    ),
    (
        "Q7: How do you handle API network timeouts and model deprecations in production?",
        "<b>Answer:</b> In <code>rag_service.py</code>, I implemented: (1) Extended HTTP request timeout to 60 seconds to prevent read timeouts during peak load, and (2) An automatic Model Fallback Loop (<code>gemini-3.6-flash</code> -> <code>gemini-1.5-flash</code> -> <code>gemini-2.0-flash</code>) so if a specific model string returns 404, the system automatically falls back to an available model."
    ),
    (
        "Q8: What is LLM Grounding, and how do you prevent hallucinations in student answers?",
        "<b>Answer:</b> Grounding forces the LLM to base its response strictly on verified context provided in the system prompt. My system prompt includes explicit instructions: <i>'Use ONLY the BTU document excerpts below. Every key claim MUST end with an inline citation [1], [2]. Do NOT invent facts not supported by sources.'</i>"
    ),
    (
        "Q9: What is CORS, and why did you configure CORSMiddleware in FastAPI?",
        "<b>Answer:</b> Cross-Origin Resource Sharing (CORS) is a browser security mechanism that blocks web pages from making HTTP requests to a different domain/port than the one that served the page. Since React runs on <code>http://localhost:8080</code> and FastAPI runs on <code>http://localhost:8000</code>, CORS middleware allows localhost cross-origin calls."
    ),
    (
        "Q10: How would you scale this RAG system to 100,000 active students?",
        "<b>Answer:</b> (1) Deploy FastAPI on AWS ECS / Kubernetes behind an Application Load Balancer with Gunicorn + Uvicorn workers. (2) Replace in-memory Qdrant with Qdrant Distributed Cloud Cluster. (3) Add Redis Caching for frequent user queries. (4) Use Celery/RabbitMQ async task queues for PDF ingestion."
    ),
    (
        "Q11: Why RAG instead of Fine-Tuning an LLM for BTU syllabus?",
        "<b>Answer:</b> RAG is superior for dynamic university syllabus documents because: (1) Zero training cost and instant indexing of new notes/PDFs. (2) Provides exact document page citations for exam study. (3) Fine-tuning is prone to hallucinations and hard to update when syllabus changes."
    ),
    (
        "Q12: How do you evaluate and trace LLM responses (LLMOps)?",
        "<b>Answer:</b> I recommend integrating <b>Langfuse</b> or <b>Arize Phoenix</b> to trace vector retrieval latency vs LLM generation latency, track token costs, and run automated RAGAS metrics (Faithfulness, Answer Relevance, Context Precision)."
    ),
    (
        "Q13: Why FastAPI over Flask or Django for Gen AI backends?",
        "<b>Answer:</b> FastAPI is built natively on Python's <code>asyncio</code> and Pydantic, making it significantly faster than Flask/Django for I/O-heavy LLM API calls and SSE (Server-Sent Events) streaming. It also auto-generates OpenAPI / Swagger UI docs."
    ),
    (
        "Q14: Explain PyMuPDF vs client-side PDF extraction.",
        "<b>Answer:</b> Client-side JS extraction relies on browser memory and worker threads which crash on large multi-page PDFs. PyMuPDF (C-compiled <code>fitz</code> engine in Python) extracts multi-page text and layout structure 10x faster with lower memory footprint."
    ),
    (
        "Q15: What advanced features would you add next to this project?",
        "<b>Answer:</b> (1) Hybrid Search combining BM25 keyword matching with Dense Vector Search using Reciprocal Rank Fusion (RRF). (2) Cross-Encoder Re-ranking using FlashRank. (3) Agentic routing using LangGraph for multi-step reasoning."
    )
]

for q, a in qa_list:
    story.append(Paragraph(q, styles['QText']))
    story.append(Spacer(1, 2))
    story.append(Paragraph(a, styles['AText']))
    story.append(Spacer(1, 6))

# Build Document
doc.build(story)
print(f"PDF successfully generated: {pdf_filename}")
