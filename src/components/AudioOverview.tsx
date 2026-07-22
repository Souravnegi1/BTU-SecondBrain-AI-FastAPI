import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, Square, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface AudioOverviewProps {
  text: string;
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];
const MAX_CHUNK_LEN = 180; // keep chunks short to dodge Chrome's long-utterance bug

function cleanForSpeech(text: string) {
  return text
    .replace(/\[\d+\]/g, "")
    .replace(/\*\*/g, "")
    .replace(/`/g, "")
    .replace(/#+\s/g, "")
    .replace(/\n+/g, ". ")
    .replace(/\s+/g, " ")
    .trim();
}

// Split cleaned text into speakable chunks on sentence boundaries
function chunkText(text: string, maxLen: number): string[] {
  const sentences = text.match(/[^.!?]+[.!?]+|\S+$/g) || [text];
  const chunks: string[] = [];
  let current = "";

  for (const s of sentences) {
    const trimmed = s.trim();
    if (!trimmed) continue;
    if ((current + " " + trimmed).trim().length > maxLen && current) {
      chunks.push(current.trim());
      current = trimmed;
    } else {
      current = (current + " " + trimmed).trim();
    }
  }
  if (current) chunks.push(current.trim());
  return chunks.length ? chunks : [text];
}

function pickBestVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const ranked = [
    /Microsoft.*(Neerja|Prabhat|Heera|Ravi).*Online/i,
    /Microsoft.*(Neerja|Prabhat|Heera|Ravi)/i,
    /Google.*(Indian English|हिन्दी)/i,
    /en[-_]IN/i,
    /Microsoft.*(Aria|Jenny|Guy|Ryan|Sonia).*Online/i,
    /Google US English|Google UK English/i,
    /Samantha|Karen|Daniel|Moira/i,
    /en[-_]GB/i,
    /en[-_]US/i,
    /^en/i,
  ];
  // Prefer local (non-network) voices first among matches, since remote voices
  // are the ones most prone to silently failing.
  for (const rx of ranked) {
    const localMatch = voices.find((x) => (rx.test(x.name) || rx.test(x.lang)) && x.localService);
    if (localMatch) return localMatch;
  }
  for (const rx of ranked) {
    const anyMatch = voices.find((x) => rx.test(x.name) || rx.test(x.lang));
    if (anyMatch) return anyMatch;
  }
  return voices.find((v) => v.localService) || voices[0];
}

function fmt(sec: number) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function AudioOverview({ text }: AudioOverviewProps) {
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [supported, setSupported] = useState(true);
  const [rate, setRate] = useState(1);
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [progress, setProgress] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  const chunksRef = useRef<string[]>([]);
  const chunkIndexRef = useRef(0);
  const startedAtRef = useRef<number>(0);
  const pausedAccumRef = useRef<number>(0);
  const pausedAtRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const rateRef = useRef(1);
  const stoppedManuallyRef = useRef(false);

  const cleaned = useMemo(() => cleanForSpeech(text), [text]);
  const estimatedTotal = useMemo(() => {
    const charsPerSec = 14 * rate;
    return Math.max(1, cleaned.length / charsPerSec);
  }, [cleaned, rate]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSupported(false);
      return;
    }
    const loadVoices = () => {
      const v = window.speechSynthesis.getVoices();
      if (v.length) setVoice((prev) => prev ?? pickBestVoice(v));
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.cancel();
      window.speechSynthesis.onvoiceschanged = null;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const stopRaf = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const tick = () => {
    if (pausedAtRef.current !== null) {
      rafRef.current = requestAnimationFrame(tick);
      return;
    }
    const now = performance.now();
    const e = (now - startedAtRef.current - pausedAccumRef.current) / 1000;
    setElapsed(e);
    setProgress(Math.min(100, (e / estimatedTotal) * 100));
    rafRef.current = requestAnimationFrame(tick);
  };

  const stop = () => {
    stoppedManuallyRef.current = true;
    window.speechSynthesis.cancel();
    setPlaying(false);
    setPaused(false);
    setProgress(0);
    setElapsed(0);
    stopRaf();
    pausedAtRef.current = null;
    pausedAccumRef.current = 0;
    chunkIndexRef.current = 0;
  };

  // Speak the next chunk in the queue; called recursively via onend
  const speakNextChunk = () => {
    if (stoppedManuallyRef.current) return;
    const chunks = chunksRef.current;
    const idx = chunkIndexRef.current;

    if (idx >= chunks.length) {
      setPlaying(false);
      setPaused(false);
      setProgress(100);
      stopRaf();
      return;
    }

    const utter = new SpeechSynthesisUtterance(chunks[idx]);
    utter.rate = rateRef.current;
    utter.pitch = 1.0;
    utter.lang = voice?.lang || "en-IN";
    if (voice) utter.voice = voice;

    utter.onend = () => {
      chunkIndexRef.current += 1;
      speakNextChunk();
    };
    utter.onerror = () => {
      // Skip the problematic chunk instead of stalling forever
      chunkIndexRef.current += 1;
      speakNextChunk();
    };

    window.speechSynthesis.speak(utter);
  };

  const speak = (r: number) => {
    stoppedManuallyRef.current = false;
    window.speechSynthesis.cancel();
    chunksRef.current = chunkText(cleaned, MAX_CHUNK_LEN);
    chunkIndexRef.current = 0;
    rateRef.current = r;

    startedAtRef.current = performance.now();
    pausedAccumRef.current = 0;
    pausedAtRef.current = null;

    // Small delay after cancel() avoids a Chrome race condition where
    // speak() called immediately after cancel() is silently dropped.
    setTimeout(() => {
      if (stoppedManuallyRef.current) return;
      speakNextChunk();
    }, 120);

    setPlaying(true);
    setPaused(false);
    setProgress(0);
    setElapsed(0);
    stopRaf();
    rafRef.current = requestAnimationFrame(tick);
  };

  const togglePlayPause = () => {
    if (!supported) return;
    if (!playing) {
      speak(rate);
      return;
    }
    if (paused) {
      window.speechSynthesis.resume();
      if (pausedAtRef.current !== null) {
        pausedAccumRef.current += performance.now() - pausedAtRef.current;
        pausedAtRef.current = null;
      }
      setPaused(false);
    } else {
      window.speechSynthesis.pause();
      pausedAtRef.current = performance.now();
      setPaused(true);
    }
  };

  const changeRate = (r: number) => {
    setRate(r);
    rateRef.current = r;
    if (playing) {
      setTimeout(() => speak(r), 80);
    }
  };

  if (!supported) {
    return (
      <Button variant="outline" size="sm" disabled className="gap-2" title="Browser TTS not available">
        <Volume2 className="h-4 w-4" />
        <span className="font-medium">🔊 Audio Overview</span>
      </Button>
    );
  }

  const remaining = Math.max(0, estimatedTotal - elapsed);

  return (
    <div className="inline-flex flex-col gap-1.5 rounded-lg border border-gold/30 bg-gold/5 p-1.5 hover:border-gold/60 transition-colors min-w-[260px] max-w-full">
      <div className="inline-flex items-center gap-1.5">
        <Button
          onClick={togglePlayPause}
          variant="ghost"
          size="sm"
          className="group gap-2 text-gold hover:bg-gold/15 hover:text-gold h-8 flex-1 justify-start"
          title={!playing ? "Listen to audio overview" : paused ? "Resume" : "Pause"}
        >
          {!playing ? (
            <>
              <Volume2 className="h-4 w-4 group-hover:scale-110 transition-transform" />
              <span className="font-medium">🔊 Audio Overview</span>
            </>
          ) : paused ? (
            <>
              <Play className="h-4 w-4" />
              <span className="font-medium">Resume</span>
            </>
          ) : (
            <>
              <Pause className="h-4 w-4" />
              <span className="font-medium">Pause</span>
            </>
          )}
        </Button>

        {playing && (
          <Button
            onClick={stop}
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0 text-gold/70 hover:text-gold hover:bg-gold/15"
            title="Stop"
          >
            <Square className="h-3.5 w-3.5" />
          </Button>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-xs font-mono font-semibold text-gold/80 hover:text-gold hover:bg-gold/15"
              title="Playback speed"
            >
              {rate}×
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-[80px]">
            {SPEEDS.map((s) => (
              <DropdownMenuItem
                key={s}
                onClick={() => changeRate(s)}
                className={`font-mono justify-between ${s === rate ? "bg-gold/10 text-gold" : ""}`}
              >
                <span>{s}×</span>
                {s === rate && <span className="text-[10px]">✓</span>}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {(playing || progress > 0) && (
        <div className="px-1.5 pb-0.5 flex flex-col gap-1">
          <Progress
            value={progress}
            className="h-1.5 bg-gold/15 [&>div]:bg-gold"
          />
          <div className="flex items-center justify-between text-[10px] font-mono text-gold/70">
            <span>{fmt(elapsed)}</span>
            {voice && (
              <span className="truncate px-2 text-gold/50" title={`${voice.name} (${voice.lang})`}>
                {voice.lang}
              </span>
            )}
            <span>-{fmt(remaining)}</span>
          </div>
        </div>
      )}
    </div>
  );
}