# BTU SecondBrain AI

**A Personalized RAG-Powered Multimodal Learning Assistant for Bikaner Technical University (BTU) Students**

![BTU SecondBrain AI](https://via.placeholder.com/800x400/003087/FFFFFF?text=BTU+SecondBrain+AI)

---

### 🎯 Project Overview

**BTU SecondBrain AI** is an intelligent second brain that helps BTU BTech students quickly understand their syllabus, notes, previous year papers, and diagrams. Students can ask questions in **English or Hindi**, upload PDFs and photos, and get accurate answers with citations along with **Audio Overview** and **AI Video Overview**.

Built as a **Final Year BTech Project (8th Semester)**.

---

### ✨ Key Features

- **True RAG System** – Answers only from uploaded BTU documents (no hallucinations)
- **Multimodal Support** – Upload PDFs + Photos (handwritten notes, diagrams, textbook pages)
- **Hindi + English Support** – Ask in Hindi, get answers in Hindi
- **Audio Overview** – Podcast-style audio explanation of answers
- **AI Video Overview** – Short narrated animated video summaries
- **Smart Citations** – Shows exact source documents
- **Quiz & Study Plan Generator**
- **Modern & Responsive UI** (Dark Mode)

---

### 🛠️ Tech Stack

- **Frontend**: React + Tailwind CSS (Built with Lovable.dev)
- **Backend**: AI Gateway with Gemini 2.5
- **Embeddings**: Hugging Face (`sentence-transformers/all-MiniLM-L6-v2`)
- **Vector Database**: pgvector
- **Multimodal**: Gemini Vision
- **Text-to-Speech**: Browser SpeechSynthesis API
- **AI Video**: Gemini-powered video generation

---

### 🚀 Live Demo

**Live Application**: [https://btu-brainwave-nexus.lovable.app/] 

---

### 📸 Screenshots

*(Add 4-5 screenshots here after deploying)*

![Chat Interface](<img width="393" height="458" alt="Screenshot 2026-04-17 233014" src="https://github.com/user-attachments/assets/00141343-9459-41dc-a8f0-d6fb39142dff" />
)
![Image Upload](screenshots/image-upload.png)
![Audio & Video](screenshots/audio-video.png)

---

### 📂 Project Structure
BTU-SecondBrain-AI/
├── src/
│   ├── components/     # Chat, Upload, Buttons
│   ├── lib/            # RAG logic
│   └── App.tsx
├── public/
├── README.md
├── package.json
└── screenshots/

---

### 🧠 How It Works (RAG Pipeline)

1. Upload BTU Syllabus PDFs + Images
2. Documents are chunked → Embedded using Hugging Face
3. User asks question (text/image)
4. Hybrid Retrieval (Vector Search + Gemini Vision)
5. Answer generated with citations + Audio/Video options

---

### 📌 Future Scope

- Mobile App (React Native / Flutter)
- Voice Input
- Integration with BTU Student Portal
- Multi-user support with authentication
- Advanced Agentic features

---

### 👨‍💻 Developed By

- **Sourav Negi**
- BTech Final Year, [Data Science]  
- Bikaner Technical University (BTU)
- Project Guide: [Dinesh matolia]

---

### 📄 License

This project is open for educational purposes.

---

**Made with ❤️ for BTU Students**
