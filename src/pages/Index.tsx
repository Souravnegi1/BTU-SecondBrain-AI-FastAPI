import { useEffect, useMemo, useRef, useState } from "react";
import { ChatMessage, ChatMsg, ChatAttachment } from "@/components/ChatMessage";
import { KnowledgeBase } from "@/components/KnowledgeBase";
import { QuizDialog } from "@/components/QuizDialog";
import { StudyPlanDialog } from "@/components/StudyPlanDialog";
import { ExplainHindi } from "@/components/ExplainHindi";
import { ThinkingLoader } from "@/components/ThinkingLoader";
import { ErrorState } from "@/components/ErrorState";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { authFetch } from "@/lib/api";
import { Send, Sparkles, GraduationCap, Menu, X, Brain, Layers, FileSearch, Zap, ImagePlus, Loader2, LogOut } from "lucide-react";

const SUGGESTIONS = [
  { icon: FileSearch, label: "Summarise Unit 1 of Operating Systems" },
  { icon: Layers, label: "What are the key topics in DBMS for the 5th sem exam?" },
  { icon: Brain, label: "Explain TCP three-way handshake with citations" },
  { icon: Zap, label: "List previous year questions on Data Structures" },
];

interface PendingAttachment {
  url: string;
  mimeType: string;
  name: string;
  path: string; // storage path so we can clean up if needed
}

const Index = () => {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAttachment[]>([]);
  const [attaching, setAttaching] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [lastQueryArgs, setLastQueryArgs] = useState<{
    content: string;
    history: ChatMsg[];
    replaceAssistantId?: string;
  } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);
  useEffect(() => {
    authFetch("/api/v1/chat/history")
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => {
        if (Array.isArray(rows) && rows.length > 0) {
          setMessages(
            rows.map((r: any) => ({
              id: r.id,
              role: r.role,
              content: r.content,
              citations:
                typeof r.citations === "string"
                  ? JSON.parse(r.citations)
                  : r.citations || [],
            }))
          );
        }
      })
      .catch(() => { });
  }, []);

  const buildPayloadMessages = (history: ChatMsg[]) =>
    history.map((m) => {
      if (m.role === "user" && m.attachments && m.attachments.length > 0) {
        return {
          role: m.role,
          content: m.content,
          attachments: m.attachments.map((a) => ({ url: a.url, mimeType: a.mimeType })),
        };
      }
      return { role: m.role, content: m.content };
    });

  const runQuery = async (
    content: string,
    history: ChatMsg[],
    replaceAssistantId?: string
  ) => {
    setLoading(true);
    setError(null);
    setLastQueryArgs({ content, history, replaceAssistantId });
    try {
      const res = await authFetch("/api/v1/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: buildPayloadMessages(history) }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`FastAPI Error [${res.status}]: ${errText}`);
      }

      const data = await res.json();
      if (data?.error) throw new Error(data.error);

      const assistant: ChatMsg = {
        id: replaceAssistantId ?? crypto.randomUUID(),
        role: "assistant",
        content: data.answer || "No answer.",
        citations: data.citations || [],
        question: content,
      };
      setMessages((prev) =>
        replaceAssistantId
          ? prev.map((m) => (m.id === replaceAssistantId ? assistant : m))
          : [...prev, assistant]
      );
      setError(null);
      setLastQueryArgs(null);

      supabase.auth.getUser().then(({ data: { user }, error: userError }) => {
        if (userError) {
          console.error("Failed to get authenticated user:", userError);
          return;
        }
        if (!user) return;
        supabase.from("chat_messages").insert([
          { role: "user", content, user_id: user.id },
          { role: "assistant", content: assistant.content, citations: assistant.citations as any, user_id: user.id },
        ]).then(() => { });
      });
    } catch (e: any) {
      const msg = e?.message || "Something went wrong while reaching the AI service.";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const retryLast = () => {
    if (!lastQueryArgs || loading) return;
    runQuery(lastQueryArgs.content, lastQueryArgs.history, lastQueryArgs.replaceAssistantId);
  };

  const send = async (text?: string) => {
    const content = (text ?? input).trim();
    const hasAttachments = pending.length > 0;
    if ((!content && !hasAttachments) || loading) return;

    const attachments: ChatAttachment[] = pending.map((p) => ({
      url: p.url,
      mimeType: p.mimeType,
      name: p.name,
    }));

    const userMsg: ChatMsg = {
      id: crypto.randomUUID(),
      role: "user",
      content,
      attachments: hasAttachments ? attachments : undefined,
    };
    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    setInput("");
    setPending([]);
    await runQuery(content, newHistory);
  };

  const regenerate = async (assistantId: string) => {
    if (loading) return;
    const idx = messages.findIndex((m) => m.id === assistantId);
    if (idx === -1) return;
    const prior = messages.slice(0, idx);
    const lastUser = [...prior].reverse().find((m) => m.role === "user");
    if (!lastUser) return;
    await runQuery(lastUser.content, prior, assistantId);
  };

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const lastUserQuestion = useMemo(
    () => [...messages].reverse().find((m) => m.role === "user")?.content || "",
    [messages]
  );

  const explainInHindi = () => {
    if (!lastUserQuestion || loading) return;
    send(`Please explain the previous answer in simple Hindi (use Devanagari script). Keep technical terms in English where appropriate. Question was: "${lastUserQuestion}"`);
  };

  const handleAttachClick = () => fileInputRef.current?.click();

  const handleAttachFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setAttaching(true);
    try {
      const next: PendingAttachment[] = [];
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp)$/i.test(file.name)) {
          toast.error(`Skipped ${file.name} — only images can be attached to chat`);
          continue;
        }
        const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `chat/${Date.now()}-${safe}`;
        const { error: upErr } = await supabase.storage
          .from("btu-images")
          .upload(path, file, { contentType: file.type || "image/jpeg" });
        if (upErr) throw upErr;
        const { data: pub } = supabase.storage.from("btu-images").getPublicUrl(path);
        next.push({ url: pub.publicUrl, mimeType: file.type || "image/jpeg", name: file.name, path });
      }
      setPending((prev) => [...prev, ...next]);
    } catch (e: any) {
      toast.error(`Attachment failed: ${e.message || e}`);
    } finally {
      setAttaching(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const removePending = (path: string) => {
    setPending((prev) => prev.filter((p) => p.path !== path));
  };

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <header className="border-b border-border/40 glass z-30 shrink-0">
        <div className="flex items-center justify-between px-4 md:px-6 h-16">
          <div className="flex items-center gap-3">
            <button
              className="md:hidden p-2 -ml-2 rounded-lg hover:bg-secondary"
              onClick={() => setSidebarOpen((s) => !s)}
              aria-label="Toggle sidebar"
            >
              {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 md:h-10 md:w-10 rounded-xl bg-gradient-primary flex items-center justify-center shadow-glow shrink-0">
                <GraduationCap className="h-5 w-5 text-primary-foreground" />
              </div>
              <div className="flex flex-col leading-tight min-w-0">
                <h1 className="font-display font-bold text-sm md:text-lg tracking-tight truncate">
                  BTU <span className="gradient-text">SecondBrain AI</span>
                </h1>
                <span className="text-[10px] md:text-[11px] text-muted-foreground font-medium truncate">
                  Personalized Multimodal RAG for BTech Syllabus
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden xl:inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-gold/10 text-gold border border-gold/30">
              <Sparkles className="h-3 w-3" />
              8th Sem Project
            </span>
            <div className="hidden md:flex gap-2">
              <QuizDialog />
              <StudyPlanDialog />
              <ExplainHindi onClick={explainInHindi} disabled={loading || !lastUserQuestion} />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => supabase.auth.signOut()}
                title="Sign out">
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* mobile actions */}
        <div className="md:hidden flex gap-2 px-4 pb-3 overflow-x-auto scrollbar-thin">
          <QuizDialog />
          <StudyPlanDialog />
          <ExplainHindi onClick={explainInHindi} disabled={loading || !lastUserQuestion} />
        </div>
      </header>

      <div className="flex-1 flex min-h-0">
        {/* Sidebar */}
        <aside
          className={`fixed md:relative inset-y-0 left-0 top-16 md:top-0 z-20 w-72 md:w-80 bg-sidebar border-r border-sidebar-border transform transition-transform md:transform-none ${sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
            }`}
        >
          <KnowledgeBase />
        </aside>

        {sidebarOpen && (
          <div
            className="fixed inset-0 top-16 bg-background/60 backdrop-blur-sm z-10 md:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Chat */}
        <main className="flex-1 flex flex-col min-w-0">
          <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin">
            <div className="max-w-4xl mx-auto px-4 md:px-8 py-6 md:py-10 space-y-6">
              {messages.length === 0 ? (
                <div className="text-center py-8 md:py-16 animate-fade-in-up">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gold/10 text-gold border border-gold/30 text-xs font-semibold uppercase tracking-wider mb-6 animate-glow-pulse">
                    <Sparkles className="h-3 w-3" />
                    Multimodal RAG for BTU Students
                  </div>
                  <h2 className="font-display text-3xl md:text-5xl font-bold tracking-tight mb-4">
                    Your <span className="gradient-text">Second Brain</span> for
                    <br />
                    BTU BTech
                  </h2>
                  <p className="text-muted-foreground max-w-xl mx-auto text-sm md:text-base">
                    Upload BTU syllabus PDFs, photos of handwritten notes, diagrams, or textbook pages —
                    then ask anything in English or Hindi. Every answer is grounded in <em>your</em> material.
                  </p>

                  <div className="mt-10 grid sm:grid-cols-2 gap-3 max-w-2xl mx-auto text-left">
                    {SUGGESTIONS.map((s, i) => (
                      <button
                        key={i}
                        onClick={() => send(s.label)}
                        className="group rounded-xl border border-border/50 bg-gradient-card p-4 hover:border-gold/40 hover:shadow-gold transition-all text-left animate-fade-in-up"
                        style={{ animationDelay: `${i * 80}ms` }}
                      >
                        <div className="flex items-start gap-3">
                          <div className="h-9 w-9 rounded-lg bg-primary/20 text-primary-glow flex items-center justify-center group-hover:bg-gold/20 group-hover:text-gold transition-colors">
                            <s.icon className="h-4 w-4" />
                          </div>
                          <p className="text-sm font-medium leading-snug pt-1.5">{s.label}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m) => (
                  <ChatMessage
                    key={m.id}
                    msg={m}
                    onRegenerate={m.role === "assistant" ? () => regenerate(m.id) : undefined}
                  />
                ))
              )}

              {loading && <ThinkingLoader />}

              {!loading && error && (
                <ErrorState
                  title="Couldn't fetch your answer"
                  message={error}
                  onRetry={lastQueryArgs ? retryLast : undefined}
                  onDismiss={() => setError(null)}
                />
              )}
            </div>
          </div>

          {/* Composer */}
          <div className="border-t border-border/40 bg-background/60 backdrop-blur p-3 md:p-5">
            <div className="max-w-4xl mx-auto">
              {pending.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-2">
                  {pending.map((p) => (
                    <div
                      key={p.path}
                      className="relative group rounded-lg overflow-hidden border border-border/60 bg-card"
                    >
                      <img src={p.url} alt={p.name} className="h-16 w-16 object-cover" />
                      <button
                        onClick={() => removePending(p.path)}
                        className="absolute top-0.5 right-0.5 p-0.5 rounded bg-background/80 text-foreground hover:bg-destructive hover:text-destructive-foreground transition-colors"
                        aria-label="Remove attachment"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="relative rounded-2xl border border-border/60 bg-card/80 focus-within:border-primary-glow/60 focus-within:shadow-glow transition-all">
                <Textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKey}
                  placeholder={pending.length > 0
                    ? "Ask about the attached image(s), or just press send…"
                    : "Ask about your BTU syllabus, notes, photos — in English or Hindi…"}
                  rows={1}
                  className="resize-none border-0 bg-transparent focus-visible:ring-0 pl-14 pr-14 min-h-[56px] max-h-40 py-4 text-base"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  multiple
                  className="hidden"
                  onChange={(e) => handleAttachFiles(e.target.files)}
                />
                <Button
                  onClick={handleAttachClick}
                  disabled={attaching || loading}
                  size="icon"
                  variant="ghost"
                  className="absolute left-2 bottom-2 h-10 w-10 rounded-xl text-muted-foreground hover:text-gold hover:bg-gold/10"
                  aria-label="Attach image"
                  title="Attach image"
                >
                  {attaching ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                </Button>
                <Button
                  onClick={() => send()}
                  disabled={loading || (!input.trim() && pending.length === 0)}
                  size="icon"
                  className="absolute right-2 bottom-2 h-10 w-10 rounded-xl bg-gradient-primary text-primary-foreground shadow-glow hover:opacity-90 disabled:opacity-40"
                  aria-label="Send"
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground text-center mt-2">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-gold/10 text-gold border border-gold/30 font-medium mr-2">
                  🌐 English or Hindi · 📎 Attach photos of notes & diagrams
                </span>
                Answers grounded in your BTU library · <kbd className="px-1 py-0.5 rounded bg-muted text-[10px]">Enter</kbd> to send · <kbd className="px-1 py-0.5 rounded bg-muted text-[10px]">Shift+Enter</kbd> for newline
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default Index;
