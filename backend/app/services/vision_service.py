import base64
import requests
from app.core.config import settings

VISION_SYSTEM_PROMPT = """You are an expert academic vision assistant for BTU (Bikaner Technical University) BTech students.

You will be given a single image (handwritten note, textbook page, diagram, whiteboard, or circuit).
Your job is to produce a rich English description that can be indexed into vector search.

Always include:
## Type
Kind of content and subject (e.g., "Operating Systems — process scheduling").

## Full Transcription
Transcribe ALL visible text verbatim. If Hindi/Devanagari, transcribe in Devanagari AND give an English translation.

## Visual Elements
Describe diagrams, arrows, boxes, shapes, axes, labels, and how parts connect.

## Key Concepts & Keywords
Bulleted list of academic concepts and keywords.

## Plain-English Summary
2-4 sentences summarizing what this image teaches.
"""

def describe_image(image_bytes: bytes, mime_type: str = "image/jpeg") -> str:
    """Send base64 encoded image to Gemini Flash Vision API and return detailed academic description."""
    if not settings.GEMINI_API_KEY or settings.GEMINI_API_KEY == "your_gemini_api_key_here":
        return "Handwritten note / diagram image uploaded."

    base64_data = base64.b64encode(image_bytes).decode("utf-8")
    
    models_to_try = [settings.GEMINI_MODEL, "gemini-3.6-flash", "gemini-1.5-flash", "gemini-2.0-flash"]
    
    payload = {
        "contents": [
            {
                "role": "user",
                "parts": [
                    {"text": f"{VISION_SYSTEM_PROMPT}\n\nDescribe this image for BTU student knowledge base."},
                    {"inline_data": {"mime_type": mime_type, "data": base64_data}}
                ]
            }
        ]
    }

    for model_name in models_to_try:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={settings.GEMINI_API_KEY}"
        try:
            res = requests.post(url, json=payload, headers={"Content-Type": "application/json"}, timeout=30)
            if res.status_code == 200:
                data = res.json()
                desc = data.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "")
                if desc.strip():
                    return desc.strip()
            elif res.status_code == 404:
                continue
        except Exception as e:
            print(f"[Vision Error] {e}")
            continue

    return "Uploaded image note/diagram."
