const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_PROMPT = `You are an expert academic vision assistant for BTU (Bikaner Technical University) BTech students.

You will be given a single image. The image may contain:
- A handwritten note or class notebook page
- A printed textbook page or syllabus scan
- A diagram, flowchart, circuit, formula, table, or chart
- A photo of a whiteboard or projector slide

Your job: produce a SINGLE rich English description that another AI can later search and reason over.

Always include, in this order, with these headings:

## Type
One short line: what kind of content this is (handwritten note / textbook page / diagram / formula / table / photo of whiteboard / etc.) and the apparent subject (e.g., "Operating Systems — process scheduling").

## Full Transcription
Transcribe ALL visible text verbatim, preserving line breaks, bullet points, and equation structure. If text is in Hindi/Devanagari, transcribe in Devanagari AND give an English translation in parentheses. For mathematical formulas use plain notation (e.g., "T(n) = O(n log n)"). If something is illegible, write [illegible].

## Visual Elements
Describe diagrams, arrows, boxes, shapes, axes, labels, colors, and how parts connect. Be specific: "Box A (CPU) connects via a downward arrow labelled 'interrupt' to Box B (Kernel)".

## Key Concepts & Keywords
A bulleted list of the academic concepts, technical terms, course topics, and keywords present. Include both English and any Hindi terms. This list helps semantic search.

## Plain-English Summary
2–4 sentences a student could use to recall what this image teaches.

Rules:
- Be thorough — this description is the ONLY thing the search index will see.
- Do NOT hallucinate content not visible in the image.
- Do NOT add disclaimers, apologies, or meta commentary.
- Output plain markdown, no code fences around the whole answer.`;

declare const Deno: any;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) throw new Error("GEMINI_API_KEY missing");

    const { imageUrl, imageBase64, mimeType } = await req.json();
    if (!imageUrl && !imageBase64) {
      return new Response(JSON.stringify({ error: "Provide imageUrl or imageBase64" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Gemini needs raw base64 image bytes (not a URL), so if a URL was given, fetch and encode it first.
    let base64Data = imageBase64;
    let finalMimeType = mimeType || "image/jpeg";

    if (!base64Data && imageUrl) {
      const imgRes = await fetch(imageUrl);
      if (!imgRes.ok) throw new Error(`Failed to fetch image from URL: ${imgRes.status}`);
      finalMimeType = imgRes.headers.get("content-type") || finalMimeType;
      const buf = new Uint8Array(await imgRes.arrayBuffer());
      let binary = "";
      for (let i = 0; i < buf.length; i++) binary += String.fromCharCode(buf[i]);
      base64Data = btoa(binary);
    }

    const res = await fetch(
       `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { text: `${SYSTEM_PROMPT}\n\nDescribe this image for a BTU student knowledge base, following the required structure exactly.` },
                { inline_data: { mime_type: finalMimeType, data: base64Data } },
              ],
            },
          ],
        }),
      }
    );

    if (!res.ok) {
      if (res.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please wait a moment." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await res.text();
      throw new Error(`AI error: ${res.status} ${t.slice(0, 300)}`);
    }

    const data = await res.json();
    const description = data.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join("").trim() || "";
    if (!description) throw new Error("Empty description from AI");

    return new Response(JSON.stringify({ description }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error("describe-image error:", e);
    return new Response(JSON.stringify({ error: e.message || "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});