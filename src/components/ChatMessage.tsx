import { useState } from "react";
import { Copy, Check, User, Sparkles, FileText, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AudioOverview } from "./AudioOverview";
import { VideoOverview } from "./VideoOverview";
import { toast } from "sonner";

export interface Citation {
  index: number;
  document_name: string;
  page?: number | null;
  snippet: string;
  similarity?: number;
}

export interface ChatAttachment {
  url: string;
  mimeType?: string;
  name?: string;
}

export interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  question?: string; // for assistant: the user question that triggered it
  attachments?: ChatAttachment[];
}

function renderWithCitations(text: string) {
  // Replace [1], [2] with styled pills
  const parts = text.split(/(\[\d+\])/g);
  return parts.map((p, i) => {
    const m = p.match(/^\[(\d+)\]$/);
    if (m) return <sup key={i} className="citation-pill">{m[1]}</sup>;
    return <span key={i}>{p}</span>;
  });
}

function MarkdownLite({ text }: { text: string }) {
  // Very lightweight: split paragraphs, handle bullets, bold
  const blocks = text.split(/\n{2,}/);
  return (
    <div className="space-y-3 leading-relaxed">
      {blocks.map((block, bi) => {
        const lines = block.split("\n");
        const isList = lines.every((l) => /^\s*[-*]\s+/.test(l));
        if (isList) {
          return (
            <ul key={bi} className="list-disc pl-5 space-y-1">
              {lines.map((l, li) => (
                <li key={li}>{renderInline(l.replace(/^\s*[-*]\s+/, ""))}</li>
              ))}
            </ul>
          );
        }
        return <p key={bi}>{renderInline(block)}</p>;
      })}
    </div>
  );
}

function renderInline(text: string) {
  // Bold **x** then citations
  const boldParts = text.split(/(\*\*[^*]+\*\*)/g);
  return boldParts.map((p, i) => {
    if (/^\*\*[^*]+\*\*$/.test(p)) {
      return <strong key={i} className="text-foreground">{renderWithCitations(p.slice(2, -2))}</strong>;
    }
    return <span key={i}>{renderWithCitations(p)}</span>;
  });
}

interface Props {
  msg: ChatMsg;
  onRegenerate?: () => void;
}

export function ChatMessage({ msg, onRegenerate }: Props) {
  const [copied, setCopied] = useState(false);
  const isUser = msg.role === "user";

  const copy = () => {
    navigator.clipboard.writeText(msg.content);
    setCopied(true);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className={`flex gap-3 md:gap-4 animate-fade-in-up ${isUser ? "flex-row-reverse" : ""}`}>
      <div
        className={`shrink-0 h-9 w-9 rounded-xl flex items-center justify-center ${
          isUser
            ? "bg-secondary text-foreground"
            : "bg-gradient-primary text-primary-foreground shadow-glow"
        }`}
      >
        {isUser ? <User className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
      </div>

      <div className={`flex-1 min-w-0 max-w-3xl ${isUser ? "flex flex-col items-end" : ""}`}>
        <div
          className={`rounded-2xl px-4 py-3 md:px-5 md:py-4 ${
            isUser
              ? "bg-secondary/80 border border-border/40"
              : "bg-gradient-card border border-border/50 shadow-card"
          }`}
        >
          {isUser ? (
            <div className="space-y-2">
              {msg.attachments && msg.attachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {msg.attachments.map((a, i) => (
                    <a
                      key={i}
                      href={a.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block rounded-lg overflow-hidden border border-border/60 hover:border-gold/60 transition-colors"
                    >
                      <img
                        src={a.url}
                        alt={a.name || "attachment"}
                        className="h-32 w-32 object-cover"
                        loading="lazy"
                      />
                    </a>
                  ))}
                </div>
              )}
              {msg.content && (
                <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
              )}
            </div>
          ) : (
            <MarkdownLite text={msg.content} />
          )}
        </div>

        {!isUser && msg.citations && msg.citations.length > 0 && (
          <div className="mt-3 w-full">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold mb-1.5 flex items-center gap-1.5">
              <FileText className="h-3 w-3 text-gold" />
              Sources from your BTU library
            </p>
            <div className="grid gap-1.5">
              {msg.citations.map((c) => (
                <div
                  key={c.index}
                  className="text-xs rounded-lg bg-muted/40 border border-border/40 px-3 py-2 flex items-start gap-2 hover:border-gold/40 transition-colors"
                >
                  <span className="citation-pill mt-0.5">{c.index}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-foreground/90 font-medium flex-wrap">
                      <FileText className="h-3 w-3 text-gold shrink-0" />
                      <span className="truncate">{c.document_name}</span>
                      {c.page && <span className="text-muted-foreground">· p.{c.page}</span>}
                      {typeof c.similarity === "number" && (
                        <span className="ml-auto inline-flex items-center gap-1">
                          <span className="text-[10px] text-muted-foreground">match</span>
                          <span className="font-mono text-gold font-semibold">
                            {(c.similarity * 100).toFixed(0)}%
                          </span>
                        </span>
                      )}
                    </div>
                    <p className="text-muted-foreground line-clamp-2 mt-0.5 italic">
                      "{c.snippet}…"
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!isUser && (
          <div className="mt-3 flex flex-wrap gap-2">
            <AudioOverview text={msg.content} />
            <VideoOverview text={msg.content} question={msg.question || "Explainer"} />
            <Button
              onClick={copy}
              variant="outline"
              size="sm"
              className="gap-2 hover:bg-accent/10 hover:border-accent/50"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
              <span className="font-medium">📋 Copy Text</span>
            </Button>
            {onRegenerate && (
              <Button
                onClick={onRegenerate}
                variant="outline"
                size="sm"
                className="gap-2 hover:bg-primary/10 hover:border-primary/50"
              >
                <RefreshCw className="h-4 w-4" />
                <span className="font-medium">Regenerate Answer</span>
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
