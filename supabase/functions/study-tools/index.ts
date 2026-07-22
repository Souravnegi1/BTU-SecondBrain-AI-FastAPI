// Quiz generator + Study plan generator using BTU documents
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
declare const Deno: any;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { mode, topic, days } = await req.json();
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: chunks } = await supabase
      .from("document_chunks")
      .select("document_name, page, content")
      .limit(40);

    const context = (chunks || [])
      .slice(0, 20)
      .map((c: any) => `From ${c.document_name}${c.page ? ` p${c.page}` : ""}: ${c.content}`)
      .join("\n\n");

    let prompt = "";
    if (mode === "quiz") {
      prompt = `Create a 5-question multiple-choice quiz for a BTU BTech student on the topic: "${topic || "general from documents"}".
Use ONLY the BTU documents below. Each question must have 4 options, mark the correct one, and include a 1-line explanation citing the source.
Return strictly JSON with no markdown fences: { "questions": [{ "q": string, "options": string[4], "correct": number, "explanation": string, "source": string }] }

Documents:
${context}`;
    } else {
      prompt = `Create a ${days || 7}-day exam study plan for a BTU BTech student${topic ? ` focused on ${topic}` : ""}.
Use the BTU documents below to choose realistic topics. Each day must have a title, 3-5 specific tasks (with topic name + estimated minutes), and one quick-revision tip.
Return strictly JSON with no markdown fences: { "plan": [{ "day": number, "title": string, "tasks": [{ "task": string, "minutes": number }], "tip": string }] }

Documents:
${context}`;
    }

    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) throw new Error("GEMINI_API_KEY missing");

    const systemPrompt = "You are a study planner for BTU BTech students. Always respond with valid JSON only, no markdown fences, no commentary.";

    const aiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: `${systemPrompt}\n\n${prompt}` }] }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      }
    );

    if (!aiRes.ok) {
      const t = await aiRes.text();
      if (aiRes.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limited, try again." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      throw new Error(t);
    }

    const aiData = await aiRes.json();
    const content = aiData.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join("") || "{}";

    let parsed: any = {};
    try { parsed = JSON.parse(content); } catch { parsed = { raw: content }; }

    return new Response(JSON.stringify(parsed), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e: any) {
    console.error("study-tools error:", e);
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});