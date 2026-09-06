# 🎓 BTU SecondBrain AI — Multimodal RAG Assistant

**A Personalized RAG-Powered Multimodal Learning & Study Assistant for Bikaner Technical University (BTU) BTech Students.**

---

### 🎯 Project Overview

**BTU SecondBrain AI** helps BTU BTech students quickly understand their syllabus, lecture notes, previous year exam papers, and handwritten diagrams. Students can ask questions in **English, Devanagari Hindi, or Hinglish**, upload syllabus PDFs and photos of handwritten notes/whiteboards, and receive accurate, exam-ready answers with exact inline citations `[1]`, `[2]`, along with **Audio Overview** (Podcast-style TTS), **AI Video Explainer**, interactive **Quiz Generator**, and **Exam Study Plan Generator**.

---

### ✨ Key Features

- **True Multimodal RAG System**: Answers grounded strictly in uploaded BTU documents (zero hallucinations).
- **Multimodal Ingestion**: Supports PDFs and image formats (.jpg, .jpeg, .png, .webp) for handwritten notes, whiteboard photos, and diagrams.
- **Vision AI Ingestion**: Uses Gemini Flash Vision API to transcribe handwritten notes, circuit diagrams, and flowcharts into vector search indexes.
- **PyMuPDF Extraction & Semantic Chunking**: ~600 token (~2400 char) chunks with sentence boundary preservation and 400 char overlap.
- **Qdrant Vector DB & Supabase PostgreSQL**: Qdrant handles 768-dimensional vector similarity search; Supabase PostgreSQL stores relational document metadata and chat logs.
- **Pydantic v2 Schema Enforcement**: Guarantees strictly valid JSON output for Quiz & Study Plan generators.
- **Multilingual (English + Hindi + Hinglish)**: Automatic language detection with dedicated "Explain in Hindi" button.
- **Automatic Model Fallback & Retry**: Robust error handling with automatic fallback (`gemini-3.6-flash` -> `gemini-1.5-flash` -> `gemini-2.0-flash`) and 60s timeout handling.

---

### 🛠️ Tech Stack

- **Frontend**: React 18 + Vite + Tailwind CSS + Shadcn UI
- **Backend Framework**: Python 3.11 + FastAPI (Async REST API with CORS)
- **Vector Database**: Qdrant Vector DB (768-dim embeddings via `gemini-embedding-001`)
- **Relational Database**: Supabase PostgreSQL (`documents`, `chat_messages` tables)
- **Document Processing**: PyMuPDF (`pymupdf`/`fitz`)
- **Multimodal Vision & Generation**: Google Gemini 3.6 Flash & Gemini Flash Vision
- **Validation**: Pydantic v2 & Pydantic Settings

---

### 📂 Project Structure

```text
BTU-SecondBrain-AI/
├── backend/                    # Python FastAPI Backend
│   ├── app/
│   │   ├── api/v1/endpoints/   # Chat, Documents, and Study Routers
│   │   ├── core/               # App configuration & settings
│   │   ├── schemas/            # Pydantic data validation schemas
│   │   └── services/           # RAG, Vector, Vision, PDF & DB services
│   ├── main.py                 # FastAPI application entrypoint
│   └── requirements.txt        # Python backend dependencies
├── src/                        # React Frontend (Vite + Tailwind)
│   ├── components/             # Chat, Upload, Audio, Video, Quiz & Plan dialogs
│   ├── pages/                  # Main Index page & router
│   └── App.tsx
├── BTU_SecondBrain_AI_Interview_Handbook.pdf  # Comprehensive Interview Guide
├── pyproject.toml              # Vercel FastAPI configuration
├── vercel.json                 # Vercel deployment configuration
└── README.md
```

---

### 🚀 Quick Start Guide

#### 1. Start Python FastAPI Backend
```bash
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8000
```
- Interactive API Docs: `http://localhost:8000/docs`

#### 2. Start React Frontend
```bash
npm install
npm run dev
```
- Open UI: `http://localhost:8080` (or `http://localhost:5173`)

---

### 📄 Interview Preparation Handbook

A comprehensive **15-Question Python Gen AI Engineer Interview Handbook** has been compiled for this project:
- **PDF Version**: `BTU_SecondBrain_AI_Interview_Handbook.pdf`

---

### 👨‍💻 Developed By

- **Sourav Negi**
- BTech Final Year (Data Science)
- Bikaner Technical University (BTU)
