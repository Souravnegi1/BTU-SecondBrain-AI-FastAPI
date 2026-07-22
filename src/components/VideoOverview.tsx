import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Pause,
  Play,
  Video,
  X,
  RotateCcw,
  Sparkles,
  BookOpen,
  Brain,
  Lightbulb,
  GraduationCap,
  Layers,
  Zap,
} from "lucide-react";

interface VideoOverviewProps {
  text: string;
  question: string;
}

function cleanForSpeech(text: string) {
  return text
    .replace(/\[\d+\]/g, "")
    .replace(/\*\*Sources:\*\*[\s\S]*$/i, "")
    .replace(/\*\*/g, "")
    .replace(/`/g, "")
    .replace(/#+\s/g, "")
    .replace(/\n+/g, ". ")
    .replace(/\s+/g, " ")
    .trim();
}

// Split into narration scenes (~ 1-2 sentences each), aiming for 4-7 scenes
function buildScenes(text: string): string[] {
  const clean = cleanForSpeech(text);
  const sentences = clean.match(/[^.!?]+[.!?]+/g) || [clean];
  const scenes: string[] = [];
  for (let i = 0; i < sentences.length; i += 2) {
    scenes.push(sentences.slice(i, i + 2).join(" ").trim());
  }
  return scenes.slice(0, 7);
}

const SCENE_ICONS = [Sparkles, BookOpen, Brain, Lightbulb, Layers, Zap, GraduationCap];
const SCENE_GRADIENTS = [
  "from-primary/40 via-primary-glow/20 to-background",
  "from-gold/30 via-primary/20 to-background",
  "from-primary-glow/40 via-primary/30 to-background",
  "from-gold/40 via-gold/10 to-background",
  "from-primary/50 via-background to-background",
  "from-primary-glow/30 via-gold/20 to-background",
  "from-gold/30 via-primary-glow/20 to-background",
];

// Royalty-free ambient B-roll from Pexels CDN — used as placeholder "AI-generated" footage.
// Cycled per scene so the explainer feels like an edited video.
const SCENE_VIDEOS = [
  "https://videos.pexels.com/video-files/2611250/2611250-hd_1920_1080_30fps.mp4", // abstract particles
  "https://videos.pexels.com/video-files/3129671/3129671-hd_1280_720_30fps.mp4", // tech grid
  "https://videos.pexels.com/video-files/3129957/3129957-hd_1280_720_25fps.mp4", // data flow
];

export function VideoOverview({ text, question }: VideoOverviewProps) {
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [finished, setFinished] = useState(false);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [sceneProgress, setSceneProgress] = useState(0); // 0..1 within current scene
  const utterRef = useRef<SpeechSynthesisUtterance | null>(null);
  const startedAtRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const scenes = useMemo(() => buildScenes(text), [text]);

  const stopAll = () => {
    window.speechSynthesis?.cancel();
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  };

  useEffect(() => {
    if (!open) {
      stopAll();
      setPlaying(false);
      setSceneIdx(0);
      setSceneProgress(0);
      setFinished(false);
    } else {
      // Auto-play when opened
      setTimeout(() => playFrom(0), 250);
    }
    return () => stopAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const tickProgress = (estDurationMs: number) => {
    const loop = () => {
      const elapsed = performance.now() - startedAtRef.current;
      const p = Math.min(1, elapsed / estDurationMs);
      setSceneProgress(p);
      if (p < 1 && playing) {
        rafRef.current = requestAnimationFrame(loop);
      }
    };
    rafRef.current = requestAnimationFrame(loop);
  };

  const playFrom = (idx: number) => {
    if (idx >= scenes.length) {
      setPlaying(false);
      setFinished(true);
      setSceneProgress(1);
      return;
    }
    setSceneIdx(idx);
    setSceneProgress(0);
    setFinished(false);
    setPlaying(true);

    const scene = scenes[idx];
    const utter = new SpeechSynthesisUtterance(scene);
    utter.rate = 1.0;
    utter.pitch = 1.0;
    utter.lang = "en-IN";
    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => /Google.*English/i.test(v.name)) ||
      voices.find((v) => /en[-_]IN/i.test(v.lang)) ||
      voices.find((v) => /en[-_](GB|US)/i.test(v.lang));
    if (preferred) utter.voice = preferred;

    // Estimate scene duration from word count (~3.2 wps at rate 1.0)
    const words = scene.split(/\s+/).length;
    const estMs = Math.max(2500, (words / 3.2) * 1000);
    startedAtRef.current = performance.now();

    utter.onend = () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      playFrom(idx + 1);
    };
    utter.onerror = () => {
      setPlaying(false);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    utterRef.current = utter;
    window.speechSynthesis.speak(utter);
    tickProgress(estMs);
  };

  const togglePlay = () => {
    if (finished) {
      playFrom(0);
      return;
    }
    if (playing) {
      stopAll();
      setPlaying(false);
    } else {
      playFrom(sceneIdx);
    }
  };

  const replay = () => {
    stopAll();
    playFrom(0);
  };

  const overallProgress = scenes.length
    ? ((sceneIdx + sceneProgress) / scenes.length) * 100
    : 0;

  const SceneIcon = SCENE_ICONS[sceneIdx % SCENE_ICONS.length];
  const gradient = SCENE_GRADIENTS[sceneIdx % SCENE_GRADIENTS.length];

  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        variant="outline"
        size="sm"
        className="group gap-2 border-primary-glow/30 bg-primary-glow/5 hover:bg-primary-glow/15 hover:border-primary-glow/60 text-primary-glow transition-all"
      >
        <Video className="h-4 w-4 group-hover:scale-110 transition-transform" />
        <span className="font-medium">🎥 AI Video Overview</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl border-border/50 bg-card/95 backdrop-blur p-0 overflow-hidden">
          <DialogTitle className="sr-only">AI Video Overview</DialogTitle>

          {/* Video stage */}
          <div
            className={`relative aspect-video bg-gradient-to-br ${gradient} overflow-hidden transition-all duration-700`}
          >
            {/* Placeholder AI-generated B-roll footage (cycles per scene) */}
            <video
              key={SCENE_VIDEOS[sceneIdx % SCENE_VIDEOS.length]}
              src={SCENE_VIDEOS[sceneIdx % SCENE_VIDEOS.length]}
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              className="absolute inset-0 h-full w-full object-cover opacity-40 mix-blend-screen animate-fade-in"
            />

            {/* Animated background blobs */}
            <div className="absolute -top-20 -left-20 h-72 w-72 rounded-full bg-primary-glow/30 blur-3xl animate-float" />
            <div
              className="absolute -bottom-20 -right-20 h-80 w-80 rounded-full bg-gold/20 blur-3xl animate-float"
              style={{ animationDelay: "1s" }}
            />
            <div
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-96 w-96 rounded-full bg-primary/20 blur-3xl animate-float"
              style={{ animationDelay: "2s" }}
            />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,transparent_0%,hsl(222_47%_6%/0.7)_100%)]" />
            <div className="absolute inset-0 bg-background/30" />

            {/* Live badge */}
            <div className="absolute top-4 left-4 z-20 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-background/60 backdrop-blur border border-border/50 text-[11px] font-semibold uppercase tracking-wider">
              <span className={`h-2 w-2 rounded-full ${playing ? "bg-red-500 animate-pulse" : "bg-muted-foreground"}`} />
              {playing ? "Now Playing" : finished ? "Finished" : "Ready"}
            </div>

            {/* Scene chip */}
            <div className="absolute top-4 right-14 z-20 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-gold/20 border border-gold/40 text-gold text-[11px] font-semibold uppercase tracking-wider">
              Scene {Math.min(sceneIdx + 1, scenes.length)} / {scenes.length}
            </div>

            {/* Close */}
            <button
              onClick={() => setOpen(false)}
              className="absolute top-3 right-3 z-30 h-8 w-8 rounded-full bg-background/60 hover:bg-background/90 flex items-center justify-center transition"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Scene content */}
            <div className="relative z-10 h-full flex flex-col items-center justify-center px-8 md:px-14 text-center">
              <div
                key={`icon-${sceneIdx}`}
                className="mb-5 h-16 w-16 rounded-2xl bg-gradient-primary shadow-glow flex items-center justify-center animate-fade-in-up"
              >
                <SceneIcon className="h-8 w-8 text-primary-foreground" />
              </div>
              <h3 className="font-display text-xl md:text-2xl font-bold mb-4 gradient-text line-clamp-2">
                {question}
              </h3>
              <p
                key={`text-${sceneIdx}`}
                className="text-base md:text-lg text-foreground/95 max-w-2xl leading-relaxed animate-fade-in-up"
              >
                {scenes[sceneIdx] || "Press play to start the explainer."}
              </p>
            </div>

            {/* Scene progress (within current scene) */}
            <div className="absolute bottom-12 left-6 right-6 z-20 h-0.5 bg-foreground/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-gold/80 transition-[width] duration-150 ease-linear"
                style={{ width: `${sceneProgress * 100}%` }}
              />
            </div>

            {/* Overall progress + scene markers */}
            <div className="absolute bottom-4 left-6 right-6 z-20">
              <div className="relative h-1.5 bg-foreground/15 rounded-full overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-gold rounded-full transition-[width] duration-150 ease-linear"
                  style={{ width: `${overallProgress}%` }}
                />
                {scenes.map((_, i) => (
                  <span
                    key={i}
                    className="absolute top-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-background/80 border border-border/60"
                    style={{ left: `calc(${(i / scenes.length) * 100}% - 4px)` }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Player controls */}
          <div className="flex items-center justify-between gap-3 p-4 bg-card border-t border-border/50">
            <div className="flex items-center gap-2">
              <Button
                onClick={togglePlay}
                size="sm"
                className="bg-gradient-gold text-gold-foreground hover:opacity-90 gap-2 font-semibold"
              >
                {playing ? (
                  <>
                    <Pause className="h-4 w-4" /> Pause
                  </>
                ) : finished ? (
                  <>
                    <RotateCcw className="h-4 w-4" /> Replay
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" /> Play
                  </>
                )}
              </Button>
              {!finished && playing && (
                <Button
                  onClick={replay}
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  title="Restart from beginning"
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground hidden sm:block">
              AI-narrated animated explainer · {scenes.length} scenes
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
