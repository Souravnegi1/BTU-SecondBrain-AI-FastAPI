
-- Add kind column to documents table for differentiating PDFs from images
ALTER TABLE public.documents 
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'pdf',
  ADD COLUMN IF NOT EXISTS thumbnail_url text,
  ADD COLUMN IF NOT EXISTS mime_type text;

-- Create a public storage bucket for images
INSERT INTO storage.buckets (id, name, public)
VALUES ('btu-images', 'btu-images', true)
ON CONFLICT (id) DO NOTHING;

-- Allow public read/write to btu-images (mirrors current btu-pdfs setup)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public read btu-images' AND tablename = 'objects' AND schemaname = 'storage') THEN
    CREATE POLICY "Public read btu-images"
      ON storage.objects FOR SELECT
      USING (bucket_id = 'btu-images');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public write btu-images' AND tablename = 'objects' AND schemaname = 'storage') THEN
    CREATE POLICY "Public write btu-images"
      ON storage.objects FOR INSERT
      WITH CHECK (bucket_id = 'btu-images');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public update btu-images' AND tablename = 'objects' AND schemaname = 'storage') THEN
    CREATE POLICY "Public update btu-images"
      ON storage.objects FOR UPDATE
      USING (bucket_id = 'btu-images');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public delete btu-images' AND tablename = 'objects' AND schemaname = 'storage') THEN
    CREATE POLICY "Public delete btu-images"
      ON storage.objects FOR DELETE
      USING (bucket_id = 'btu-images');
  END IF;
END $$;
