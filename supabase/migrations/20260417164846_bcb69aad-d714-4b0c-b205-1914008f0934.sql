create extension if not exists vector;

alter table public.document_chunks
  add column if not exists embedding vector(1536);

create index if not exists idx_document_chunks_embedding
  on public.document_chunks
  using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);

alter table public.documents
  add column if not exists chunk_count integer;

CREATE OR REPLACE FUNCTION public.match_document_chunks(
  query_embedding vector(1536),
  match_count integer DEFAULT 6,
  filter_user_id uuid DEFAULT NULL
)
returns table (
  id uuid,
  document_id uuid,
  document_name text,
  page integer,
  content text,
  similarity float
)
language sql
stable
security definer
set search_path = public
as $$
  select
    dc.id,
    dc.document_id,
    dc.document_name,
    dc.page,
    dc.content,
    1 - (dc.embedding <=> query_embedding) as similarity
  from public.document_chunks dc
  where dc.embedding is not null
  order by dc.embedding <=> query_embedding
  limit match_count;
$$;