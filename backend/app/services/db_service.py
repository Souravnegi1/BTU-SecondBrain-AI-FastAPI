import json
from typing import List, Dict, Any, Optional
from supabase import create_client, Client
from app.core.config import settings

class SupabaseDatabaseService:
    def __init__(self):
        self.client: Optional[Client] = None
        self._initialize_client()

    def _initialize_client(self):
        if settings.SUPABASE_URL and settings.SUPABASE_KEY and settings.SUPABASE_KEY != "your_supabase_anon_or_service_role_key":
            try:
                self.client = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
                print("[Database] Supabase PostgreSQL client connected successfully.")
            except Exception as e:
                print(f"[Database Warning] Could not connect to Supabase: {e}")
        else:
            print("[Database] Supabase URL or Key not set. Running in Local Storage mode.")

    def save_document(self, doc_info: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        if not self.client:
            raise RuntimeError("Supabase client is not configured")

        record = {
            "id": doc_info["id"],
            "name": doc_info["name"],
            "file_path": doc_info["name"],
            "size_bytes": doc_info["size_bytes"],
            "page_count": doc_info["page_count"],
            "chunk_count": doc_info["chunk_count"],
            "status": "ready",
            "user_id": doc_info["user_id"],
        }
        res = self.client.table("documents").insert(record).execute()
        return res.data[0] if res.data else None

    def fetch_documents(self, user_id: str) -> List[Dict[str, Any]]:
        if not self.client:
            raise RuntimeError("Supabase client is not configured")

        res = (
            self.client.table("documents")
            .select("*")
            .eq("user_id", user_id)
            .order("created_at", desc=True)
            .execute()
        )
        return res.data or []

    def save_chat_message(self, role: str, content: str, citations: List[Dict[str, Any]] = None) -> Optional[Dict[str, Any]]:
        """Insert user / assistant message into Supabase PostgreSQL public.chat_messages table."""
        if not self.client:
            return None
        try:
            record = {
                "role": role,
                "content": content,
                "citations": json.dumps(citations or [])
            }
            res = self.client.table("chat_messages").insert(record).execute()
            return res.data[0] if res.data else None
        except Exception as e:
            print(f"[Database Error] Failed to save chat message to Supabase: {e}")
            return None

    def fetch_chat_messages(self, limit: int = 50) -> List[Dict[str, Any]]:
        """Query recent chat conversation logs from Supabase PostgreSQL public.chat_messages table."""
        if not self.client:
            return []
        try:
            res = self.client.table("chat_messages").select("*").order("created_at", desc=True).limit(limit).execute()
            return res.data or []
        except Exception as e:
            print(f"[Database Error] Failed to fetch chat messages from Supabase: {e}")
            return []

db_service = SupabaseDatabaseService()
