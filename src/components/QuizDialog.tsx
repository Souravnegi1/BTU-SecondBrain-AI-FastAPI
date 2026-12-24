import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Brain, Loader2, Check, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { authFetch } from "@/lib/api";

interface QuizQ {
  q: string;
  options: string[];
  correct: number;
  explanation: string;
  source?: string;
}

export function QuizDialog() {
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState("");
  const [loading, setLoading] = useState(false);
  const [quiz, setQuiz] = useState<QuizQ[] | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const generate = async () => {
    setLoading(true);
    setQuiz(null);
    setAnswers({});
    setSubmitted(false);
    try {
      const res = await authFetch("/api/v1/study/quiz/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic }),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Quiz generation error [${res.status}]: ${errText}`);
      }
      const data = await res.json();
      if (data?.error) throw new Error(data.error);
      setQuiz(data.questions || []);
    } catch (e: any) {
      toast.error(e.message || "Failed to generate quiz");
    } finally {
      setLoading(false);
    }
  };

  const score = quiz ? quiz.filter((q, i) => answers[i] === q.correct).length : 0;

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setQuiz(null); setAnswers({}); setSubmitted(false); } }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2 border-gold/30 hover:border-gold hover:bg-gold/10 text-gold-soft hover:text-gold">
          <Brain className="h-4 w-4" />
          Quiz Generator
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto scrollbar-thin">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl gradient-text">📝 Quiz Generator</DialogTitle>
        </DialogHeader>

        {!quiz && (
          <div className="space-y-4 pt-2">
            <div>
              <Label className="text-sm">Topic (optional)</Label>
              <Input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Operating Systems — Process Scheduling"
                className="mt-1.5"
              />
            </div>
            <Button onClick={generate} disabled={loading} className="w-full bg-gradient-primary text-primary-foreground gap-2">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Brain className="h-4 w-4" />}
              Generate 5-Question Quiz
            </Button>
            <p className="text-xs text-muted-foreground">
              Questions are generated from your uploaded BTU documents.
            </p>
          </div>
        )}

        {quiz && (
          <div className="space-y-5 pt-2">
            {quiz.map((q, i) => (
              <div key={i} className="rounded-xl border border-border/60 bg-card/50 p-4 animate-fade-in-up" style={{ animationDelay: `${i * 60}ms` }}>
                <p className="font-medium mb-3">
                  <span className="text-gold mr-2">Q{i + 1}.</span>
                  {q.q}
                </p>
                <div className="space-y-2">
                  {q.options.map((opt, j) => {
                    const picked = answers[i] === j;
                    const isCorrect = submitted && j === q.correct;
                    const isWrong = submitted && picked && j !== q.correct;
                    return (
                      <button
                        key={j}
                        onClick={() => !submitted && setAnswers({ ...answers, [i]: j })}
                        disabled={submitted}
                        className={`w-full text-left rounded-lg px-3 py-2 text-sm border transition-all flex items-start gap-2 ${isCorrect
                            ? "border-emerald-500/60 bg-emerald-500/10"
                            : isWrong
                              ? "border-destructive/60 bg-destructive/10"
                              : picked
                                ? "border-primary-glow/60 bg-primary-glow/10"
                                : "border-border/60 hover:border-primary-glow/40 hover:bg-primary-glow/5"
                          }`}
                      >
                        <span className="font-semibold text-muted-foreground">{String.fromCharCode(65 + j)}.</span>
                        <span className="flex-1">{opt}</span>
                        {isCorrect && <Check className="h-4 w-4 text-emerald-500" />}
                        {isWrong && <X className="h-4 w-4 text-destructive" />}
                      </button>
                    );
                  })}
                </div>
                {submitted && (
                  <p className="mt-3 text-xs text-muted-foreground border-t border-border/50 pt-2">
                    <span className="text-gold font-semibold">Why: </span>{q.explanation}
                    {q.source && <span className="block mt-1 italic">Source: {q.source}</span>}
                  </p>
                )}
              </div>
            ))}

            {!submitted ? (
              <Button onClick={() => setSubmitted(true)} className="w-full bg-gradient-gold text-gold-foreground font-semibold">
                Submit Quiz
              </Button>
            ) : (
              <div className="text-center py-4">
                <p className="text-3xl font-display font-bold gradient-text">
                  {score}/{quiz.length}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  {score === quiz.length ? "Perfect score! 🎉" : score >= quiz.length / 2 ? "Solid effort. Keep going!" : "Keep studying — you've got this."}
                </p>
                <Button onClick={() => { setQuiz(null); setAnswers({}); setSubmitted(false); }} variant="outline" className="mt-4">
                  New Quiz
                </Button>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
