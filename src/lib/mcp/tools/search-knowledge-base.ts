import { createClient } from "@supabase/supabase-js";
import { defineTool, type ToolContext } from "@lovable.dev/mcp-js";
import { z } from "zod";

const HF_MODEL = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2";
const HF_URL = `https://router.huggingface.co/hf-inference/models/${HF_MODEL}/pipeline/feature-extraction`;

async function embedQuery(text: string): Promise<number[]> {
  const token = process.env.HF_TOKEN;
  if (!token) throw new Error("HF_TOKEN is not configured");
  const res = await fetch(HF_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ inputs: [text.slice(0, 2000)], options: { wait_for_model: true } }),
  });
  if (!res.ok) throw new Error(`Embed failed [${res.status}]: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  if (Array.isArray(json) && Array.isArray(json[0])) return json[0] as number[];
  if (Array.isArray(json) && typeof json[0] === "number") return json as number[];
  throw new Error("Unexpected embedding response shape");
}

function userClient(ctx: ToolContext) {
  return createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      global: { headers: { Authorization: `Bearer ${ctx.getToken()}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
}

export default defineTool({
  name: "search_knowledge_base",
  title: "Search knowledge base",
  description:
    "Semantic (vector) search over the signed-in BTU SecondBrain user's uploaded PDFs and image descriptions. Returns the most relevant chunks with document name, page, and snippet.",
  inputSchema: {
    query: z.string().min(1).describe("Natural-language question or topic. English works best; Hindi and Hinglish are also accepted."),
    limit: z.number().int().min(1).max(20).optional().describe("Number of chunks to return (default 6)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ query, limit }, ctx) => {
    if (!ctx.isAuthenticated()) {
      return { content: [{ type: "text", text: "Not authenticated." }], isError: true };
    }
    try {
      const vec = await embedQuery(query);
      const supabase = userClient(ctx);
      const { data, error } = await supabase.rpc("match_document_chunks", {
        query_embedding: `[${vec.join(",")}]` as any,
        match_count: limit ?? 6,
        filter_user_id: ctx.getUserId(),
      });
      if (error) {
        return { content: [{ type: "text", text: error.message }], isError: true };
      }
      const results = (data ?? []).map((r: any) => ({
        document_name: r.document_name,
        page: r.page,
        similarity: r.similarity,
        snippet: (r.content || "").slice(0, 600),
        document_id: r.document_id,
      }));
      return {
        content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
        structuredContent: { results },
      };
    } catch (e: any) {
      return { content: [{ type: "text", text: e.message || String(e) }], isError: true };
    }
  },
});
