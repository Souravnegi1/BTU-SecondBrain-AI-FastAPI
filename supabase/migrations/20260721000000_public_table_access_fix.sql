-- Fix public table access for documents, chunks, and chat messages
-- This ensures both anon and authenticated roles can use the app tables

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.documents TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.document_chunks TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chat_messages TO anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.documents TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.document_chunks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chat_messages TO authenticated;

GRANT ALL ON public.documents TO service_role;
GRANT ALL ON public.document_chunks TO service_role;
GRANT ALL ON public.chat_messages TO service_role;

DROP POLICY IF EXISTS "public all documents" ON public.documents;
DROP POLICY IF EXISTS "public all chunks" ON public.document_chunks;
DROP POLICY IF EXISTS "public all messages" ON public.chat_messages;

CREATE POLICY "public all documents" ON public.documents FOR ALL
  USING (true)
  WITH CHECK (true);

CREATE POLICY "public all chunks" ON public.document_chunks FOR ALL
  USING (true)
  WITH CHECK (true);

CREATE POLICY "public all messages" ON public.chat_messages FOR ALL
  USING (true)
  WITH CHECK (true);
