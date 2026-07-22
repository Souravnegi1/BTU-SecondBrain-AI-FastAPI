create table public.documents (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  file_path text not null,
  size_bytes bigint,
  page_count int,
  status text not null default 'processing',
  error text,
  created_at timestamptz not null default now()
);

create table public.document_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  document_name text not null,
  page int,
  chunk_index int not null,
  content text not null,
  tokens jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index idx_document_chunks_document_id on public.document_chunks(document_id);

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  role text not null,
  content text not null,
  citations jsonb default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.documents enable row level security;
alter table public.document_chunks enable row level security;
alter table public.chat_messages enable row level security;

create policy "public all documents" on public.documents for all using (true) with check (true);
create policy "public all chunks" on public.document_chunks for all using (true) with check (true);
create policy "public all messages" on public.chat_messages for all using (true) with check (true);

insert into storage.buckets (id, name, public) values ('btu-pdfs', 'btu-pdfs', true)
on conflict (id) do nothing;

create policy "public read btu-pdfs" on storage.objects for select using (bucket_id = 'btu-pdfs');
create policy "public upload btu-pdfs" on storage.objects for insert with check (bucket_id = 'btu-pdfs');
create policy "public delete btu-pdfs" on storage.objects for delete using (bucket_id = 'btu-pdfs');