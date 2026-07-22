// Embeds text via Hugging Face Inference API (sentence-transformers/all-MiniLM-L6-v2, 384 dims)
// Used by ingest-pdf and chat-rag.

// Deno may not be defined in some TypeScript environments; declare to avoid TS errors
// Embeds text via OpenAI Embeddings API (text-embedding-3-small)
// Used by ingest-pdf and chat-rag.

// Deno may not be defined in some TypeScript environments; declare to avoid TS errors
declare const Deno: any;

// Avoid "Cannot redeclare block-scoped variable 'corsHeaders'" when the module
// is re-evaluated at runtime in some runtimes; declare to avoid TS errors
const corsHeaders = (globalThis as any).__corsHeaders || ((globalThis as any).__corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
});

const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:batchEmbedContents";

async function embedBatch(texts: string[], apiKey: string): Promise<number[][]> {
  const res = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      requests: texts.map((text) => ({
        model: "models/gemini-embedding-001",
        content: { parts: [{ text }] },
        outputDimensionality: 768, // keep this so it matches your existing column
      })),
    }),
  });

  if (!res.ok) {
    const t = await res.text();
    throw new Error(`Gemini embed failed [${res.status}]: ${t.slice(0, 300)}`);
  }

  const json = await res.json();

  if (Array.isArray(json.embeddings)) {
    return json.embeddings.map((e: any) => e.values);
  }

  throw new Error("Unexpected embedding response shape");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  try {
    const token = Deno.env.get("GEMINI_API_KEY");
    if (!token) throw new Error("GEMINI_API_KEY not configured");

    const { texts } = await req.json();
    if (!Array.isArray(texts) || texts.length === 0) {
      return new Response(JSON.stringify({ error: "texts must be a non-empty array" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const safe = texts.map((t: string) => (t || "").slice(0, 2000));
    const vectors = await embedBatch(safe, token);

    return new Response(JSON.stringify({ embeddings: vectors }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error("embed error:", e);
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});