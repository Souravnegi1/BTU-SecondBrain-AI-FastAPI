import { defineTool, type ToolContext } from "@lovable.dev/mcp-js";
import { z } from "zod";

export default defineTool({
  name: "ask_btu",
  title: "Ask BTU SecondBrain",
  description:
    "Run a grounded RAG answer over the signed-in user's BTU Knowledge Base. Same pipeline as the in-app chat: multilingual (English/Hindi/Hinglish), pgvector retrieval, Gemini generation, inline citations. Returns an answer string plus a citations array.",
  inputSchema: {
    question: z.string().min(1).describe("The question to ask. English, Hindi (Devanagari), or Hinglish are all supported."),
  },
  annotations: { readOnlyHint: true, idempotentHint: false, openWorldHint: false },
  handler: async ({ question }, ctx) => {
    if (!ctx.isAuthenticated()) {
      return { content: [{ type: "text", text: "Not authenticated." }], isError: true };
    }
    try {
      const res = await fetch(`${process.env.SUPABASE_URL}/functions/v1/chat-rag`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${ctx.getToken()}`,
          "Content-Type": "application/json",
          apikey: process.env.SUPABASE_PUBLISHABLE_KEY!,
        },
        body: JSON.stringify({ messages: [{ role: "user", content: question }] }),
      });
      const data = await res.json();
      if (!res.ok || data?.error) {
        return { content: [{ type: "text", text: data?.error || `chat-rag failed [${res.status}]` }], isError: true };
      }
      return {
        content: [{ type: "text", text: data.answer || "" }],
        structuredContent: { answer: data.answer, citations: data.citations ?? [] },
      };
    } catch (e: any) {
      return { content: [{ type: "text", text: e.message || String(e) }], isError: true };
    }
  },
});
