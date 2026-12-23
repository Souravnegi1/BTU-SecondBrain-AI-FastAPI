import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Upload, FileText, Trash2, Loader2, BookOpen, Image as ImageIcon, FileType2, Sparkles } from "lucide-react";
import { parsePdf } from "@/lib/pdf";
import { toast } from "sonner";

interface Doc {
  id: string;
  name: string;
  page_count: number | null;
  chunk_count: number | null;
  status: string;
  size_bytes: number | null;
  created_at: string;
  kind: string;
  thumbnail_url: string | null;
  mime_type: string | null;
}

const ACCEPTED_TYPES = "application/pdf,image/jpeg,image/jpg,image/png,image/webp";
const ACCEPTED_EXT = /\.(pdf|jpe?g|png|webp)$/i;

function isImageFile(file: File) {
  return file.type.startsWith("image/") || /\.(jpe?g|png|webp)$/i.test(file.name);
}

function isPdfFile(file: File) {
  return file.type === "application/pdf" || /\.pdf$/i.test(file.name);
}

export function KnowledgeBase() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMsg, setProgressMsg] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const getAccessToken = async (): Promise<string> => {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (!session?.access_token) throw new Error("Please sign in again.");
    return session.access_token;
  };
  const load = async () => {
    try {
      const token = await getAccessToken();
      const res = await fetch("/api/v1/documents", {
        headers: { Authorization: `Bearer ${token}` },
       });
      if (res.ok) {
        const data = await res.json();
        setDocs(data || []);
      }
    } catch {
      // Ignore if backend is starting
    }
  };

  useEffect(() => {
    load();
  }, []);

  const getCurrentUserId = async (): Promise<string> => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data?.user?.id) {
      throw new Error("Not authenticated. Please reload the page and try again.");
    }
    return data.user.id;
  };

  const processPdf = async (file: File) => {
    const userId = await getCurrentUserId();

    setProgress(2);
    setProgressMsg(`Reading ${file.name}…`);
    const path = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const { error: upErr } = await supabase.storage.from("btu-pdfs").upload(path, file, {
      contentType: "application/pdf",
    });
    if (upErr) throw upErr;

    const { data: docRow, error: docErr } = await supabase
      .from("documents")
      .insert({
        name: file.name,
        file_path: path,
        size_bytes: file.size,
        status: "processing",
        kind: "pdf",
        mime_type: "application/pdf",
        user_id: userId,
      })
      .select()
      .single();
    if (docErr) throw docErr;

    setProgressMsg(`Parsing ${file.name}…`);
    const { pageCount, chunks } = await parsePdf(file, (pct, msg) => {
      setProgress(pct);
      setProgressMsg(msg);
    });

    if (chunks.length === 0) {
      throw new Error("No readable text found in this PDF (it may be scanned images).");
    }

    const EMBED_BATCH = 32;
    let inserted = 0;
    for (let i = 0; i < chunks.length; i += EMBED_BATCH) {
      const batch = chunks.slice(i, i + EMBED_BATCH);
      setProgressMsg(`Embedding ${i + 1}–${Math.min(i + EMBED_BATCH, chunks.length)} of ${chunks.length}…`);

      const { data: embedData, error: embedErr } = await supabase.functions.invoke("embed", {
        body: { texts: batch.map((c) => c.content) },
      });
      if (embedErr) throw embedErr;
      if (embedData?.error) throw new Error(embedData.error);
      const embeddings: number[][] = embedData.embeddings;

      const rows = batch.map((c, j) => ({
        document_id: docRow.id,
        document_name: file.name,
        page: c.page,
        chunk_index: c.chunk_index,
        content: c.content,
        tokens: c.tokens,
        embedding: embeddings[j] as any,
        user_id: userId,
      }));

      const { error: chunkErr } = await supabase.from("document_chunks").insert(rows);
      if (chunkErr) throw chunkErr;
      inserted += rows.length;
      setProgressMsg(`Indexed ${inserted}/${chunks.length} chunks with vectors…`);
    }

    await supabase
      .from("documents")
      .update({ status: "ready", page_count: pageCount, chunk_count: chunks.length })
      .eq("id", docRow.id);

    toast.success(`Indexed ${file.name} — ${pageCount} pages, ${chunks.length} vector chunks`);
  };

  const processImage = async (file: File) => {
    const userId = await getCurrentUserId();

    setProgress(5);
    setProgressMsg(`Uploading ${file.name}…`);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${Date.now()}-${safeName}`;
    const { error: upErr } = await supabase.storage.from("btu-images").upload(path, file, {
      contentType: file.type || "image/jpeg",
    });
    if (upErr) throw upErr;

    const { data: pub } = supabase.storage.from("btu-images").getPublicUrl(path);
    const publicUrl = pub.publicUrl;

    setProgress(20);
    const { data: docRow, error: docErr } = await supabase
      .from("documents")
      .insert({
        name: file.name,
        file_path: path,
        size_bytes: file.size,
        status: "processing",
        kind: "image",
        mime_type: file.type || "image/jpeg",
        thumbnail_url: publicUrl,
        user_id: userId,
      })
      .select()
      .single();
    if (docErr) throw docErr;

    setProgress(35);
    setProgressMsg(`Reading image with vision AI…`);
    const { data: descData, error: descErr } = await supabase.functions.invoke("describe-image", {
      body: { imageUrl: publicUrl, mimeType: file.type || "image/jpeg" },
    });
    if (descErr) throw descErr;
    if (descData?.error) throw new Error(descData.error);
    const description: string = descData.description;
    if (!description || description.length < 20) {
      throw new Error("Vision AI returned an empty description.");
    }

    setProgress(70);
    setProgressMsg(`Embedding image description…`);
    const { data: embedData, error: embedErr } = await supabase.functions.invoke("embed", {
      body: { texts: [description] },
    });
    if (embedErr) throw embedErr;
    if (embedData?.error) throw new Error(embedData.error);
    const embedding: number[] = embedData.embeddings[0];

    setProgress(90);
    setProgressMsg(`Saving to knowledge base…`);
    const { error: chunkErr } = await supabase.from("document_chunks").insert([
      {
        document_id: docRow.id,
        document_name: file.name,
        page: null,
        chunk_index: 0,
        content: description,
        tokens: {},
        embedding: embedding as any,
        user_id: userId,
      },
    ]);
    if (chunkErr) throw chunkErr;

    await supabase
      .from("documents")
      .update({ status: "ready", chunk_count: 1 })
      .eq("id", docRow.id);

    setProgress(100);
    toast.success(`Indexed image ${file.name} — vision description added to knowledge base`);
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    for (const file of Array.from(files)) {
      if (!ACCEPTED_EXT.test(file.name)) {
        toast.error(`Skipped ${file.name} — only PDFs and images (.jpg .png .webp) are supported`);
        continue;
      }
      try {
        setProgress(30);
        setProgressMsg(`Uploading ${file.name} to Python FastAPI backend…`);
        
        const formData = new FormData();
        formData.append("file", file);

        const token = await getAccessToken();
        const res = await fetch("/api/v1/documents/upload", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
           body: formData,
        });

        if (!res.ok) {
          const errText = await res.text();
          throw new Error(`FastAPI Error [${res.status}]: ${errText}`);
        }

        const data = await res.json();
        setProgress(100);
        toast.success(`Ingested ${file.name} successfully into vector store`);
      } catch (e: any) {
        console.error(e);
        toast.error(`Failed to process ${file.name}: ${e.message || e}`);
      }
    }
    setProgress(0);
    setProgressMsg("");
    setUploading(false);
    load();
  };

  const remove = async (doc: Doc) => {
    if (!confirm(`Remove "${doc.name}" and all its indexed chunks?`)) return;
    await supabase.from("documents").delete().eq("id", doc.id);
    if (doc.kind === "image" && doc.thumbnail_url) {
      // best-effort: also remove the underlying file
      const path = doc.thumbnail_url.split("/btu-images/")[1];
      if (path) await supabase.storage.from("btu-images").remove([path]);
    }
    toast.success(`Removed ${doc.name}`);
    load();
  };

  const onDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!uploading) setDragOver(true);
  };
  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    // Only clear when leaving the drop zone itself, not child elements
    if (e.currentTarget === e.target) setDragOver(false);
  };
  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!uploading) setDragOver(true);
  };
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    if (uploading) return;
    handleFiles(e.dataTransfer.files);
  };

  const pdfCount = docs.filter((d) => d.kind !== "image").length;
  const imgCount = docs.filter((d) => d.kind === "image").length;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-5 py-4 border-b border-sidebar-border">
        <div className="flex items-center gap-2 text-gold">
          <BookOpen className="h-4 w-4" />
          <h2 className="font-display font-semibold tracking-wide text-sm uppercase">Knowledge Base</h2>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          Drop syllabus PDFs or photos of notes & diagrams
        </p>
      </div>

      {/* Drag & drop zone */}
      <div className="px-4 pt-4 pb-3 border-b border-sidebar-border">
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_TYPES}
          multiple
          className="hidden"
          disabled={uploading}
          onChange={(e) => handleFiles(e.target.files)}
        />
        <button
          type="button"
          onClick={() => !uploading && fileInputRef.current?.click()}
          onDragEnter={onDragEnter}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          disabled={uploading}
          aria-label="Upload PDFs or images"
          className={`relative w-full rounded-2xl border-2 border-dashed p-5 transition-all duration-200 text-center overflow-hidden group ${
            uploading
              ? "border-border/60 bg-muted/30 cursor-wait"
              : dragOver
                ? "border-gold bg-gold/10 shadow-gold scale-[1.01]"
                : "border-border/60 bg-gradient-card hover:border-gold/60 hover:bg-gold/5 cursor-pointer"
          }`}
        >
          {/* Decorative scan line on hover */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-gold/5 opacity-0 group-hover:opacity-100 transition-opacity" />

          {uploading ? (
            <div className="relative flex flex-col items-center gap-2 py-2">
              <div className="h-12 w-12 rounded-2xl bg-gradient-primary flex items-center justify-center shadow-glow">
                <Loader2 className="h-6 w-6 animate-spin text-primary-foreground" />
              </div>
              <p className="text-sm font-semibold text-foreground">Processing your files…</p>
            </div>
          ) : (
            <div className="relative flex flex-col items-center gap-3">
              {/* Icon stack: PDF + image */}
              <div className="flex items-center gap-2">
                <div className="h-12 w-12 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center -rotate-6 group-hover:-rotate-12 transition-transform shadow-card">
                  <FileType2 className="h-6 w-6 text-primary-glow" />
                </div>
                <div className="h-14 w-14 rounded-xl bg-gradient-primary flex items-center justify-center shadow-glow group-hover:scale-105 transition-transform">
                  <Upload className="h-7 w-7 text-primary-foreground" />
                </div>
                <div className="h-12 w-12 rounded-xl bg-gold/15 border border-gold/30 flex items-center justify-center rotate-6 group-hover:rotate-12 transition-transform shadow-card">
                  <ImageIcon className="h-6 w-6 text-gold" />
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  {dragOver ? "Drop to upload" : "Drag & drop or click to upload"}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  PDFs · JPG · PNG · WEBP — multiple files supported
                </p>
              </div>

              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-gold font-semibold">
                <Sparkles className="h-3 w-3" />
                Auto-indexed with vision AI
              </div>
            </div>
          )}
        </button>

        {uploading && (
          <div className="mt-3 space-y-2 animate-fade-in">
            <div className="relative h-2 rounded-full bg-muted/40 overflow-hidden border border-border/40">
              <div
                className="absolute inset-y-0 left-0 progress-glow rounded-full transition-all duration-300 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] text-muted-foreground truncate flex items-center gap-1.5">
                <Loader2 className="h-3 w-3 animate-spin text-primary-glow shrink-0" />
                <span className="truncate">{progressMsg}</span>
              </p>
              <span className="text-[11px] font-mono font-semibold text-gold shrink-0">{progress}%</span>
            </div>
          </div>
        )}
      </div>

      {/* Library list */}
      <div className="flex-1 overflow-y-auto scrollbar-thin px-3 py-3">
        {docs.length > 0 && (
          <div className="px-2 mb-2 flex items-center justify-between">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
              Your Library
            </p>
            <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
              {pdfCount > 0 && (
                <span className="inline-flex items-center gap-1">
                  <FileType2 className="h-3 w-3 text-primary-glow" />
                  {pdfCount}
                </span>
              )}
              {imgCount > 0 && (
                <span className="inline-flex items-center gap-1">
                  <ImageIcon className="h-3 w-3 text-gold" />
                  {imgCount}
                </span>
              )}
            </div>
          </div>
        )}

        {docs.length === 0 && !uploading && (
          <div className="text-center px-4 py-10">
            <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-muted/40 border border-border/40 mb-3">
              <FileText className="h-7 w-7 text-muted-foreground/50" />
            </div>
            <p className="text-sm text-muted-foreground">
              No documents yet.
            </p>
            <p className="text-xs text-muted-foreground/70 mt-1">
              Drop your first BTU PDF or photo above.
            </p>
          </div>
        )}

        <ul className="space-y-2">
          {docs.map((d) => {
            const isImage = d.kind === "image";
            const isProcessing = d.status === "processing";
            return (
              <li
                key={d.id}
                className="group rounded-xl p-2.5 bg-card/40 border border-border/40 hover:border-gold/40 hover:bg-sidebar-accent transition-all flex items-start gap-3 animate-fade-in"
              >
                {/* Thumbnail / type icon */}
                <div className="relative shrink-0">
                  {isImage && d.thumbnail_url ? (
                    <img
                      src={d.thumbnail_url}
                      alt={d.name}
                      loading="lazy"
                      className="h-12 w-12 rounded-lg object-cover border border-border/60"
                    />
                  ) : isImage ? (
                    <div className="h-12 w-12 rounded-lg bg-gold/15 border border-gold/30 flex items-center justify-center">
                      <ImageIcon className="h-5 w-5 text-gold" />
                    </div>
                  ) : (
                    <div className="h-12 w-12 rounded-lg bg-primary/15 border border-primary/30 flex items-center justify-center">
                      <FileType2 className="h-5 w-5 text-primary-glow" />
                    </div>
                  )}
                  {/* Type badge */}
                  <span
                    className={`absolute -bottom-1 -right-1 px-1 py-px rounded text-[8px] font-bold uppercase tracking-wider border ${
                      isImage
                        ? "bg-gold text-background border-gold"
                        : "bg-primary text-primary-foreground border-primary"
                    }`}
                  >
                    {isImage ? "IMG" : "PDF"}
                  </span>
                </div>

                {/* Meta */}
                <div className="flex-1 min-w-0 pt-0.5">
                  <p className="text-sm font-medium truncate" title={d.name}>
                    {d.name}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {isProcessing ? (
                      <span className="inline-flex items-center gap-1 text-primary-glow">
                        <Loader2 className="h-2.5 w-2.5 animate-spin" />
                        Indexing…
                      </span>
                    ) : isImage ? (
                      <>
                        <span className="text-gold font-medium">Image</span>
                        {d.chunk_count ? ` · ${d.chunk_count} vector` : ""}
                        {d.size_bytes ? ` · ${(d.size_bytes / 1024).toFixed(0)} KB` : ""}
                      </>
                    ) : (
                      <>
                        <span className="text-primary-glow font-medium">PDF</span>
                        {d.page_count ? ` · ${d.page_count} pages` : ""}
                        {d.chunk_count ? ` · ${d.chunk_count} vectors` : ""}
                        {d.size_bytes ? ` · ${(d.size_bytes / 1024 / 1024).toFixed(1)} MB` : ""}
                      </>
                    )}
                  </p>
                </div>

                <button
                  onClick={() => remove(d)}
                  className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 hover:bg-destructive/20 rounded-md text-muted-foreground hover:text-destructive shrink-0"
                  aria-label={`Remove ${d.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
