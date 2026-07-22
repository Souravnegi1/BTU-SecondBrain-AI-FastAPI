
-- 1. Profiles table
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile read" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "own profile write" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

-- 2. Add user_id to existing tables
ALTER TABLE public.documents ADD COLUMN user_id uuid;
ALTER TABLE public.document_chunks ADD COLUMN user_id uuid;
ALTER TABLE public.chat_messages ADD COLUMN user_id uuid;

CREATE INDEX ON public.documents(user_id);
CREATE INDEX ON public.document_chunks(user_id);
CREATE INDEX ON public.chat_messages(user_id);

-- 3. Replace public policies with owner-scoped policies
DROP POLICY IF EXISTS "public all documents" ON public.documents;
DROP POLICY IF EXISTS "public all chunks" ON public.document_chunks;
DROP POLICY IF EXISTS "public all messages" ON public.chat_messages;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.documents TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.document_chunks TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chat_messages TO anon;
GRANT ALL ON public.documents TO service_role;
GRANT ALL ON public.document_chunks TO service_role;
GRANT ALL ON public.chat_messages TO service_role;

CREATE POLICY "public all documents" ON public.documents FOR ALL
  USING (true) WITH CHECK (true);
CREATE POLICY "public all chunks" ON public.document_chunks FOR ALL
  USING (true) WITH CHECK (true);
CREATE POLICY "public all messages" ON public.chat_messages FOR ALL
  USING (true) WITH CHECK (true);

-- 4. Update match_document_chunks to scope by user
CREATE OR REPLACE FUNCTION public.match_document_chunks(query_embedding vector, match_count integer DEFAULT 6, filter_user_id uuid DEFAULT NULL)
RETURNS TABLE(id uuid, document_id uuid, document_name text, page integer, content text, similarity double precision)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT dc.id, dc.document_id, dc.document_name, dc.page, dc.content,
         1 - (dc.embedding <=> query_embedding) AS similarity
  FROM public.document_chunks dc
  WHERE dc.embedding IS NOT NULL
    AND (filter_user_id IS NULL OR dc.user_id = filter_user_id)
  ORDER BY dc.embedding <=> query_embedding
  LIMIT match_count;
$$;

-- 5. Trigger: on new profile creation, first user inherits legacy orphan rows
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  is_first boolean;
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email,'@',1)),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;

  SELECT count(*) = 1 INTO is_first FROM public.profiles;
  IF is_first THEN
    UPDATE public.documents SET user_id = NEW.id WHERE user_id IS NULL;
    UPDATE public.document_chunks SET user_id = NEW.id WHERE user_id IS NULL;
    UPDATE public.chat_messages SET user_id = NEW.id WHERE user_id IS NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 6. Updated_at trigger for profiles
CREATE OR REPLACE FUNCTION public.tg_set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
