import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CalendarDays, Loader2, Lightbulb } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { authFetch } from "@/lib/api";

interface PlanDay {
  day: number;
  title: string;
  tasks: { task: string; minutes: number }[];
  tip: string;
}

export function StudyPlanDialog() {
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState("");
  const [days, setDays] = useState(7);
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<PlanDay[] | null>(null);

  const generate = async () => {
    setLoading(true);
    setPlan(null);
    try {
      const res = await authFetch("/api/v1/study/study-plan/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, days }),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Study plan generation error [${res.status}]: ${errText}`);
      }
      const data = await res.json();
      if (data?.error) throw new Error(data.error);
      setPlan(data.plan || []);
    } catch (e: any) {
      toast.error(e.message || "Failed to generate plan");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setPlan(null); }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2 border-primary-glow/30 hover:border-primary-glow hover:bg-primary-glow/10 text-primary-glow">
          <CalendarDays className="h-4 w-4" />
          Study Plan
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto scrollbar-thin">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl gradient-text">📅 Study Plan Generator</DialogTitle>
        </DialogHeader>

        {!plan && (
          <div className="space-y-4 pt-2">
            <div>
              <Label className="text-sm">Focus area (optional)</Label>
              <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. DBMS unit 3" className="mt-1.5" />
            </div>
            <div>
              <Label className="text-sm">Number of days</Label>
              <Input type="number" min={3} max={30} value={days} onChange={(e) => setDays(Number(e.target.value) || 7)} className="mt-1.5" />
            </div>
            <Button onClick={generate} disabled={loading} className="w-full bg-gradient-primary text-primary-foreground gap-2">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarDays className="h-4 w-4" />}
              Build My Study Plan
            </Button>
          </div>
        )}

        {plan && (
          <div className="space-y-3 pt-2">
            {plan.map((d, i) => (
              <div key={d.day} className="rounded-xl border border-border/60 bg-card/50 p-4 animate-fade-in-up" style={{ animationDelay: `${i * 50}ms` }}>
                <div className="flex items-center gap-3 mb-2">
                  <div className="h-9 w-9 rounded-lg bg-gradient-gold flex items-center justify-center font-bold text-gold-foreground">
                    {d.day}
                  </div>
                  <h3 className="font-display font-semibold">{d.title}</h3>
                </div>
                <ul className="space-y-1.5 mb-3 ml-1">
                  {d.tasks.map((t, j) => (
                    <li key={j} className="text-sm flex items-start gap-2">
                      <span className="text-gold mt-1">•</span>
                      <span className="flex-1">{t.task}</span>
                      <span className="text-xs text-muted-foreground shrink-0">{t.minutes} min</span>
                    </li>
                  ))}
                </ul>
                <div className="flex items-start gap-2 text-xs text-primary-glow bg-primary-glow/5 rounded-md px-2.5 py-1.5">
                  <Lightbulb className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                  <span>{d.tip}</span>
                </div>
              </div>
            ))}
            <Button onClick={() => setPlan(null)} variant="outline" className="w-full">
              New Plan
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
