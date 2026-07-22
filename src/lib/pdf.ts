import * as pdfjs from "pdfjs-dist";
// Use CDN worker that matches the installed version
pdfjs.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

const STOPWORDS = new Set(
  "the a an and or but of in on at to for is are was were be been being have has had do does did will would could should may might can i you he she it we they this that these those what which who whom whose when where why how with by from as not no if then than so about into over under again further more most some such only own same also just very like please tell explain define describe give need want know question".split(" ")
);

export type ParsedChunk = {
  page: number;
  chunk_index: number;
  content: string;
  tokens: Record<string, number>;
};

function tokenize(text: string): Record<string, number> {
  const counts: Record<string, number> = {};
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .forEach((t) => {
      if (t.length > 2 && !STOPWORDS.has(t)) counts[t] = (counts[t] || 0) + 1;
    });
  return counts;
}

// ~600 tokens ≈ 2400 chars, 100 token overlap ≈ 400 chars
function chunkText(text: string, maxChars = 2400, overlap = 400): string[] {
  const out: string[] = [];
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return out;
  let i = 0;
  while (i < cleaned.length) {
    const end = Math.min(cleaned.length, i + maxChars);
    let slice = cleaned.slice(i, end);
    // try to break on sentence boundary
    if (end < cleaned.length) {
      const lastDot = slice.lastIndexOf(". ");
      if (lastDot > maxChars * 0.5) slice = slice.slice(0, lastDot + 1);
    }
    out.push(slice.trim());
    if (end >= cleaned.length) break;
    i += Math.max(1, slice.length - overlap);
  }
  return out.filter((s) => s.length > 40);
}

export async function parsePdf(
  file: File,
  onProgress?: (pct: number, msg: string) => void
): Promise<{ pageCount: number; chunks: ParsedChunk[] }> {
  const buf = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: buf }).promise;
  const pageCount = pdf.numPages;
  const chunks: ParsedChunk[] = [];
  let chunkIdx = 0;

  for (let p = 1; p <= pageCount; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const text = content.items.map((it: any) => it.str).join(" ");
    const pieces = chunkText(text);
    for (const piece of pieces) {
      chunks.push({
        page: p,
        chunk_index: chunkIdx++,
        content: piece,
        tokens: tokenize(piece),
      });
    }
    onProgress?.(Math.round((p / pageCount) * 100), `Parsing page ${p}/${pageCount}`);
  }
  return { pageCount, chunks };
}
