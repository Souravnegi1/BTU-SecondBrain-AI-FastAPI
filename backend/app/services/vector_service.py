import uuid
import requests
import random
from typing import List, Dict, Any, Optional
from qdrant_client import QdrantClient
from qdrant_client.models import Distance, VectorParams, PointStruct , Filter , FieldCondition , MatchValue
from app.core.config import settings

class VectorStoreService:
    def __init__(self):
        # Initialize Qdrant Client (In-Memory or Persistent)
        if settings.QDRANT_API_KEY:
            self.client = QdrantClient(url=settings.QDRANT_LOCATION, api_key=settings.QDRANT_API_KEY)
        else:
            self.client = QdrantClient(location=settings.QDRANT_LOCATION)


        self.collection_name = "btu_knowledge_base"
        self.vector_dim = 768  # Gemini embedding-001 dimension
        self.documents_meta = {} # In-memory metadata index

        self._ensure_collection()

    def _ensure_collection(self):
        collections = [c.name for c in self.client.get_collections().collections]
        if self.collection_name not in collections:
            self.client.create_collection(
                collection_name=self.collection_name,
                vectors_config=VectorParams(size=self.vector_dim, distance=Distance.COSINE),
            )

    def get_embedding(self, text: str) -> List[float]:
        """Generate 768-dim vector embedding using Google Gemini Embeddings."""
        if not settings.GEMINI_API_KEY or settings.GEMINI_API_KEY == "your_gemini_api_key_here":
            # Fallback mock embedding if API key is not yet set
            return [random.uniform(-0.1, 0.1) for _ in range(768)]

        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key={settings.GEMINI_API_KEY}"
            response = requests.post(
                url,
                json={
                    "model": "models/gemini-embedding-001",
                    "content": {"parts": [{"text": text[:2000]}]},
                    "outputDimensionality": 768
                },
                headers={"Content-Type": "application/json"},
                timeout=10
            )
            if response.status_code == 200:
                data = response.json()
                return data.get("embedding", {}).get("values", [])
            else:
                print(f"[Warning] Embedding API returned status {response.status_code}: {response.text}")
                return [random.uniform(-0.1, 0.1) for _ in range(768)]
        except Exception as e:
            print(f"[Warning] Failed to fetch embeddings from Gemini (Network/DNS issue): {e}")
            return [random.uniform(-0.1, 0.1) for _ in range(768)]

    def add_chunks(self, doc_id: str, doc_name: str, chunks: List[Dict[str, Any]], user_id: Optional[str] = None) -> int:
        points = []
        for chunk in chunks:
            vector = self.get_embedding(chunk["content"])
            point_id = str(uuid.uuid4())
            points.append(PointStruct(
                id=point_id,
                vector=vector,
                payload={
                    "user_id": user_id,
                    "document_id": doc_id,
                    "document_name": doc_name,
                    "page": chunk["page"],
                    "chunk_index": chunk["chunk_index"],
                    "content": chunk["content"]
                }
            ))

        if points:
            self.client.upsert(collection_name=self.collection_name, points=points)

        return len(points)

    def search_similar(self, query_text: str, user_id: Optional[str] = None, top_k: int = 8) -> List[Dict[str, Any]]:
        query_vector = self.get_embedding(query_text)
        
        q_filter = None
        if user_id:
            q_filter = Filter(
                must=[FieldCondition(key="user_id", match=MatchValue(value=user_id))]
            )

        # Use modern QdrantClient query_points method
        search_result = self.client.query_points(
            collection_name=self.collection_name,
            query=query_vector,
            query_filter=q_filter,
            limit=top_k
        ).points

        results = []
        for res in search_result:
            results.append({
                "id": str(res.id),
                "document_id": res.payload.get("document_id"),
                "document_name": res.payload.get("document_name"),
                "page": res.payload.get("page"),
                "content": res.payload.get("content"),
                "similarity": round(float(res.score), 4)
            })
        return results

    def list_documents(self) -> List[Dict[str, Any]]:
        return list(self.documents_meta.values())

vector_store = VectorStoreService()
