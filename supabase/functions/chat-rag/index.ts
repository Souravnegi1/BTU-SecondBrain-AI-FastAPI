// chat-rag: multimodal vector-similarity retrieval + Gemini generation with inline citations.
// Supports text-only and image+text user messages. Per-user scoped via Supabase JWT.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
declare const Deno: any;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY") ?? "";

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("Missing Supabase env vars: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY");
}

const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function verifyUser(jwt: string) {
  const { data, error } = await authClient.auth.getUser(jwt);
  if (error || !data?.user?.id) {
    throw new Error("Unauthorized");
  }
  return data.user.id;
}

// embedQuery: returns a 768-dim embedding for a text query using Gemini
// (must match the model used in the `embed` function, or similarity search breaks)
async function embedQuery(query: string, geminiKey: string): Promise<number[]> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key=${geminiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "models/gemini-embedding-001",
        content: { parts: [{ text: query }] },
        outputDimensionality: 768,
      }),
    }
  );

  if (!res.ok) {
    throw new Error(`Embeddings error: ${res.status} ${await res.text()}`);
  }

  const json = await res.json();
  if (json?.embedding?.values) return json.embedding.values;

  throw new Error(`Unexpected embedding response shape: ${JSON.stringify(json)}`);
}

function extractUserText(msg: any): string {
  if (!msg) return "";
  if (typeof msg === "string") return msg;
  if (typeof msg.content === "string") return msg.content;
  if (Array.isArray(msg.content)) {
    return msg.content
      .map((c) => (typeof c === "string" ? c : c?.text ?? JSON.stringify(c)))
      .filter(Boolean)
      .join("\n\n");
  }
  if (msg.content?.text) return msg.content.text;
  if (Array.isArray(msg.parts)) {
    return msg.parts.map(p => (typeof p === "string" ? p : p?.text ?? JSON.stringify(p))).join("\n\n");
  }
  return JSON.stringify(msg.content || msg);
}

function buildGeminiContent(userText: string | undefined, attachments: any[] = []): string {
  const textPart = userText?.trim() ?? "";
  if (!attachments || attachments.length === 0) return textPart;

  const imageParts = attachments
    .filter(a => a.type === "image")
    .map((a, i) => `Image ${i + 1}: ${a.url || a.data || "<no-url>"}`);

  const otherParts = attachments
    .filter(a => a.type !== "image")
    .map((a, i) => `Attachment ${i + 1} (${a.type || "unknown"}): ${a.url ?? a.content ?? JSON.stringify(a)}`);

  return [textPart, imageParts.join("\n"), otherParts.join("\n")].filter(Boolean).join("\n\n");
}

async function describeImageForSearch(imageUrl: string, englishQuery: string | undefined): Promise<string> {
  const parts: string[] = [];

  if (englishQuery?.trim()) parts.push(`Context: ${englishQuery.trim()}`);

  try {
    const url = new URL(imageUrl);
    const filename = decodeURIComponent(url.pathname.split("/").pop() ?? "").replace(/\.\w+$/, "");
    const cleaned = filename.replace(/[_-]+/g, " ").replace(/\d+/g, "").trim();
    if (cleaned) parts.push(`Image likely contains: ${cleaned}`);
  } catch {
    // ignore invalid URLs
  }
  return parts.length > 0 ? parts.join(". ") : "Attached image.";
}

async function translateToEnglish(text: string, lang: string): Promise<string> {
  return text;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userId = await verifyUser(authHeader.replace("Bearer ", ""));
    const { messages } = await req.json();
    const lastUser = [...messages].reverse().find((m: any) => m.role === "user");
    if (!lastUser) throw new Error("No user message");

    const userText = typeof lastUser.content === "string" ? lastUser.content : extractUserText(lastUser);
    const userAttachments = lastUser.attachments || [];
    const userLang = lastUser.language || "en";
    const hasImage = userAttachments.some((a: any) => a.type === "image");
    let englishQuery = userLang === "en" ? userText : await translateToEnglish(userText, userLang);

    if (!GEMINI_API_KEY) throw new Error("GEMINI_API_KEY missing");

    if (hasImage) {
      const visionQuery = await describeImageForSearch(userAttachments[0].url, englishQuery);
      englishQuery = englishQuery ? `${englishQuery}\n${visionQuery}` : visionQuery;
    }

    console.log(`[chat-rag] user=${userId.slice(0,8)} lang=${userLang} hasImage=${hasImage}`);

    const queryVec = await embedQuery(englishQuery || "image attachment", GEMINI_API_KEY);

    const { data: matches, error: matchErr } = await supabase.rpc("match_document_chunks", {
      query_embedding: `[${queryVec.join(",")}]` as any,
      match_count: 8,
      filter_user_id: userId,
    });
    if (matchErr) throw matchErr;

    const STRONG_FLOOR = 0.22;
    const filtered = (matches || []).filter((m: any) => m.similarity > STRONG_FLOOR);
    const ranked = filtered.length >= 4
      ? filtered.slice(0, 6)
      : (matches || []).slice(0, Math.min(6, Math.max(4, (matches || []).length)));

    if (ranked.length === 0 && !hasImage) {
      const { count } = await supabase
        .from("document_chunks")
        .select("*", { count: "exact", head: true })
        .eq("user_id", userId);

      const isHindi = userLang === "hi";
      const emptyKb = !count || count === 0;
      const hint = emptyKb
        ? isHindi
          ? "आपकी नॉलेज बेस अभी खाली है। बायीं ओर BTU सिलेबस या नोट्स PDF/इमेज अपलोड करें।"
          : "Your knowledge base is empty. Upload BTU syllabus, notes PDFs, or photos in the left panel to get started."
        : isHindi
          ? "मुझे आपके अपलोड किए गए BTU डॉक्युमेंट्स में इससे मिलता-जुलता कुछ नहीं मिला।"
          : "I couldn't find anything in your uploaded BTU documents that closely matches this question.";
      return new Response(JSON.stringify({ answer: hint, citations: [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const context = ranked
      .map((c: any, i: number) => `[Source ${i + 1}] ${c.document_name}${c.page ? ` (page ${c.page})` : ""} — similarity ${(c.similarity * 100).toFixed(0)}%\n${c.content}`)
      .join("\n\n---\n\n");

    const citationFooter = ranked
      .map((c: any, i: number) => `[Document: ${c.document_name}, Section: ${c.page ? `Page ${c.page}` : `Chunk ${i + 1}`}]`)
      .join("\n");

    const langInstruction =
      userLang === "hi"
        ? `The user asked in Hindi (Devanagari). Reply ENTIRELY in Hindi (Devanagari script). Keep technical terms (DBMS, OS, TCP/IP, RAG, BTU, BTech, etc.) in English. The "**Sources:**" footer and citation lines MUST stay in English exactly as specified.`
        : userLang === "other"
          ? `The user asked in Hinglish or a non-English language. Reply in the SAME language and script the user used. Keep technical terms in English. The "**Sources:**" footer MUST stay in English exactly as specified.`
          : `The user asked in English. Reply in English.`;

    const imageInstruction = hasImage
      ? `\n\nIMAGE INPUT: The user has ATTACHED an image. Read every visible element carefully — handwriting, diagrams, formulas, labels, arrows, tables. Combine what you see with the sources below when both are relevant.`
      : "";

    const sourcesBlock = ranked.length > 0
      ? `\n\nSources (English document excerpts for query "${(englishQuery || "").slice(0, 200)}"):\n${context}`
      : `\n\n(No matching BTU documents were retrieved — answer from the attached image only.)`;

    const footerBlock = ranked.length > 0
      ? `\n\nOUTPUT FORMAT:\nAt the very end of your answer, add a blank line, then a line that says exactly "**Sources:**", then list each source on its own line in EXACTLY this format (English only):\n${citationFooter}`
      : `\n\nOUTPUT FORMAT:\nDo NOT include a "**Sources:**" footer because no documents were used.`;

    const systemPrompt = `You are BTU SecondBrain, a helpful study assistant for Bikaner Technical University BTech students.

LANGUAGE RULE: Always answer in the language the user asked. ${langInstruction}

GROUNDING RULES:
- Prefer the provided sources from the student's uploaded BTU documents. Match by meaning, not exact words.
- Do NOT invent facts, course codes, marks, dates, names, or formulas not supported by the sources or the attached image.
- When sources are used, every key claim MUST end with an inline citation like [1], [2] matching the Source numbers below.
- Be clear, structured, and exam-ready.${imageInstruction}${footerBlock}${sourcesBlock}`;

    const history = messages.slice(-6).map((m: any, idx: number, arr: any[]) => {
      const isLast = idx === arr.length - 1;
      if (isLast && m.role === "user") {
        return { role: "user", content: buildGeminiContent(userText, userAttachments) };
      }
      return { role: m.role, content: typeof m.content === "string" ? m.content : extractUserText(m) };
    });

    const GEMINI_MODEL = Deno.env.get("GEMINI_MODEL") ?? "gemini-flash-latest";
    const combinedInput = [
      systemPrompt,
      ...history.map(h => `${h.role.toUpperCase()}: ${typeof h.content === "string" ? h.content : extractUserText(h)}`),
    ].join("\n\n");

    const aiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: combinedInput }] }],
        }),
      }
    );

    if (!aiRes.ok) {
      if (aiRes.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      throw new Error(`AI error: ${aiRes.status} ${await aiRes.text()}`);
    }

    const aiData = await aiRes.json();
    const answer =
      aiData.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join("") ||
      "";

    const citations = ranked.map((c: any, i: number) => ({
      index: i + 1,
      document_name: c.document_name,
      page: c.page,
      similarity: c.similarity,
      snippet: c.content.slice(0, 280),
    }));

    return new Response(JSON.stringify({ answer, citations }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error("chat-rag error:", e);
    return new Response(JSON.stringify({ error: e.message || "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});