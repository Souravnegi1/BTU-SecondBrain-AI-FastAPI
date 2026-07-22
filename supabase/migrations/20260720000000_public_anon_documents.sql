-- Grant anonymous access to documents and related tables for public app usage

REVOKE ALL ON public.documents FROM anon;
REVOKE ALL ON public.document_chunks FROM anon;
REVOKE ALL ON public.chat_messages FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.documents TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.document_chunks TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chat_messages TO anon;

DROP POLICY IF EXISTS "own docs" ON public.documents;
DROP POLICY IF EXISTS "own chunks" ON public.document_chunks;
DROP POLICY IF EXISTS "own messages" ON public.chat_messages;
DROP POLICY IF EXISTS "public all documents" ON public.documents;
DROP POLICY IF EXISTS "public all chunks" ON public.document_chunks;
DROP POLICY IF EXISTS "public all messages" ON public.chat_messages;

CREATE POLICY "public all documents" ON public.documents FOR ALL
  USING (true) WITH CHECK (true);
CREATE POLICY "public all chunks" ON public.document_chunks FOR ALL
  USING (true) WITH CHECK (true);
CREATE POLICY "public all messages" ON public.chat_messages FOR ALL
  USING (true) WITH CHECK (true);
