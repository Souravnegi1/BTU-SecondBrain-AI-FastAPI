import pymupdf as fitz
import re
from typing import List, Dict, Any, Tuple

def chunk_text(text: str, max_chars: int = 2400, overlap: int = 400) -> List[str]:
    """Split text into semantic chunks breaking on sentence boundaries."""
    chunks = []
    cleaned = re.sub(r'\s+', ' ', text).strip()
    if not cleaned:
        return chunks

    i = 0
    while i < len(cleaned):
        end = min(len(cleaned), i + max_chars)
        slice_text = cleaned[i:end]
        
        # Try breaking on sentence ending (. )
        if end < len(cleaned):
            last_dot = slice_text.rfind('. ')
            if last_dot > int(max_chars * 0.5):
                slice_text = slice_text[:last_dot + 1]
                
        chunk = slice_text.strip()
        if len(chunk) > 40:
            chunks.append(chunk)
            
        if end >= len(cleaned):
            break
        i += max(1, len(slice_text) - overlap)
        
    return chunks

def extract_pdf_chunks(file_bytes: bytes, filename: str) -> Tuple[int, List[Dict[str, Any]]]:
    """
    Extract text page-by-page from PDF bytes using PyMuPDF (fitz)
    and return page count + list of chunks.
    """
    doc = fitz.open(stream=file_bytes, filetype="pdf")
    page_count = len(doc)
    chunks = []
    chunk_idx = 0

    for page_num in range(1, page_count + 1):
        page = doc.load_page(page_num - 1)
        text = page.get_text("text")
        
        page_chunks = chunk_text(text)
        for chunk_content in page_chunks:
            chunks.append({
                "page": page_num,
                "chunk_index": chunk_idx,
                "content": chunk_content,
                "document_name": filename
            })
            chunk_idx += 1

    doc.close()
    return page_count, chunks
