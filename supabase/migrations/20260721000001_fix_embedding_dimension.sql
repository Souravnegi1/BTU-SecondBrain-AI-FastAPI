-- Fix vector dimension mismatch for document chunk embeddings.
-- The app currently uses 384-dimensional Hugging Face embeddings,
-- so the PostgreSQL vector column must also be 384 dimensions.

ALTER TABLE public.document_chunks
  ALTER COLUMN embedding TYPE vector(384)
  USING embedding[1:384];

CREATE OR REPLACE FUNCTION public.match_document_chunks(
  query_embedding vector(384),
  match_count integer DEFAULT 6,
  filter_user_id uuid DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  document_id uuid,
  document_name text,
  page integer,
  content text,
  similarity double precision
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    dc.id,
    dc.document_id,
    dc.document_name,
    dc.page,
    dc.content,
    1 - (dc.embedding <=> query_embedding) AS similarity
  FROM public.document_chunks dc
  WHERE dc.embedding IS NOT NULL
    AND (filter_user_id IS NULL OR dc.user_id = filter_user_id)
  ORDER BY dc.embedding <=> query_embedding
  LIMIT match_count;
$$;
