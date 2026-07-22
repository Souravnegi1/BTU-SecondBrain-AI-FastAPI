import { useEffect, useState } from "react";
import { Sparkles, Brain, FileSearch, Layers, Zap } from "lucide-react";

const STAGES = [
  { icon: FileSearch, text: "Searching your BTU knowledge base…" },
  { icon: Layers, text: "Ranking the most relevant chunks with cosine similarity…" },
  { icon: Brain, text: "Composing a grounded, exam-ready answer…" },
  { icon: Zap, text: "Adding inline citations from your sources…" },
];

export function ThinkingLoader() {
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setStage((s) => (s + 1) % STAGES.length);
    }, 1800);
    return () => clearInterval(id);
  }, []);

  const StageIcon = STAGES[stage].icon;

  return (
    <div className="flex gap-3 md:gap-4 animate-fade-in">
      {/* Avatar with pulsing ring */}
      <div className="shrink-0 h-9 w-9 rounded-xl bg-gradient-primary flex items-center justify-center shadow-glow pulse-ring">
        <Sparkles className="h-4 w-4 text-primary-foreground" />
      </div>

      <div className="flex-1 min-w-0 max-w-3xl">
        {/* Skeleton lines */}
        <div className="rounded-2xl px-5 py-4 bg-gradient-card border border-border/50 shadow-card space-y-3">
          {/* Live stage indicator */}
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-lg bg-primary/15 border border-primary-glow/30 flex items-center justify-center">
              <StageIcon className="h-3.5 w-3.5 text-primary-glow animate-pulse" />
            </div>
            <span
              key={stage}
              className="text-sm text-foreground/90 font-medium animate-fade-in"
            >
              {STAGES[stage].text}
            </span>
            <span className="ml-1 inline-flex items-center gap-1">
              <span className="typing-dot" />
              <span className="typing-dot" />
              <span className="typing-dot" />
            </span>
          </div>

          {/* Shimmering skeleton lines */}
          <div className="space-y-2 pt-1">
            <div className="h-2.5 rounded-full shimmer-skeleton w-[92%]" />
            <div className="h-2.5 rounded-full shimmer-skeleton w-[78%]" />
            <div className="h-2.5 rounded-full shimmer-skeleton w-[85%]" />
            <div className="h-2.5 rounded-full shimmer-skeleton w-[60%]" />
          </div>
        </div>

        {/* Stage breadcrumb */}
        <div className="mt-2 flex gap-1.5 px-1">
          {STAGES.map((_, i) => (
            <span
              key={i}
              className={`h-0.5 flex-1 rounded-full transition-all duration-500 ${
                i <= stage ? "bg-gold" : "bg-border/40"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
