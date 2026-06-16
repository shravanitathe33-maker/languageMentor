import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { aiScoreSpeaking, aiSpeakingPractice } from "@/lib/ai.functions";
import { recordProgress, getProfile } from "@/lib/learn.functions";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRef, useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Mic, Square, RefreshCw, Volume2, Sparkles } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/app/speaking")({
  head: () => ({ meta: [{ title: "Speaking — LanguageMentor AI" }] }),
  component: SpeakingPage,
});

// Fallback prompts when AI items haven't loaded yet
const FALLBACK_ITEMS = [
  { text: "Hello, how are you?", translation: "Hello, how are you?", pronunciation: "heh-loh how ar yoo", tip: "" },
];

type ResultT = Awaited<ReturnType<typeof aiScoreSpeaking>>;

interface SpeechRecognitionEventLike { results: ArrayLike<ArrayLike<{ transcript: string }>>; }
interface SpeechRecognitionLike { lang: string; interimResults: boolean; continuous: boolean; onresult: ((e: SpeechRecognitionEventLike) => void) | null; onerror: ((e: unknown) => void) | null; onend: (() => void) | null; start: () => void; stop: () => void; }

function getRecognizer(): SpeechRecognitionLike | null {
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

const LANG_CODES: Record<string, string> = {
  English: "en-US", Spanish: "es-ES", French: "fr-FR", German: "de-DE", Italian: "it-IT",
  Portuguese: "pt-PT", Dutch: "nl-NL", Russian: "ru-RU", Polish: "pl-PL", Turkish: "tr-TR",
  Arabic: "ar-SA", Hindi: "hi-IN", Marathi: "mr-IN", Bengali: "bn-IN", Tamil: "ta-IN",
  "Mandarin Chinese": "zh-CN", Japanese: "ja-JP", Korean: "ko-KR", Vietnamese: "vi-VN",
};

function SpeakingPage() {
  const fetchProfile = useServerFn(getProfile);
  const fetchPractice = useServerFn(aiSpeakingPractice);
  const score = useServerFn(aiScoreSpeaking);
  const record = useServerFn(recordProgress);
  const { data: profile } = useQuery({ queryKey: ["profile"], queryFn: () => fetchProfile() });
  const { data: practice, refetch: refetchPractice, isFetching: practiceLoading } = useQuery({
    queryKey: ["speaking-practice", profile?.target_language],
    queryFn: () => fetchPractice(),
    enabled: !!profile?.target_language,
    staleTime: 1000 * 60 * 30,
  });

  const items = practice?.items?.length ? practice.items : FALLBACK_ITEMS;
  const [promptIdx, setPromptIdx] = useState(0);
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [result, setResult] = useState<ResultT | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const [supported, setSupported] = useState(true);

  useEffect(() => { setSupported(!!getRecognizer()); }, []);

  const current = items[promptIdx % items.length];

  function start() {
    const rec = getRecognizer();
    if (!rec) { toast.error("Speech recognition not supported in this browser. Try Chrome."); return; }
    rec.lang = LANG_CODES[profile?.target_language ?? "English"] ?? "en-US";
    rec.interimResults = true;
    rec.continuous = true;
    let finalText = "";
    rec.onresult = (e) => {
      let interim = "";
      for (let i = 0; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (i < e.results.length - 1 || (e.results[i] as unknown as { isFinal?: boolean }).isFinal) finalText += t + " ";
        else interim = t;
      }
      setTranscript((finalText + interim).trim());
    };
    rec.onerror = () => setRecording(false);
    rec.onend = () => setRecording(false);
    rec.start();
    recRef.current = rec;
    setRecording(true);
    setTranscript("");
    setResult(null);
  }

  function stop() { recRef.current?.stop(); setRecording(false); }

  function speak(text: string) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LANG_CODES[profile?.target_language ?? "English"] ?? "en-US";
    window.speechSynthesis.speak(u);
  }

  const submit = useMutation({
    mutationFn: () => score({ data: { prompt: `Say in ${profile?.target_language}: "${current.text}" (meaning: ${current.translation})`, transcript } }),
    onSuccess: async (r) => {
      setResult(r);
      await record({ data: { module: "speaking", score: r.overall, meta: { text: current.text } } });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  return (
    <div className="p-6 md:p-10 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Speaking practice</h1>
        <p className="text-muted-foreground">Speak in {profile?.target_language}. Get instant pronunciation, fluency, and grammar scores.</p>
      </div>

      <Card className="p-6">
        <div className="flex items-center justify-between mb-2">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">
            Practice {(promptIdx % items.length) + 1} / {items.length}{practiceLoading ? " · loading…" : ""}
          </div>
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" onClick={() => refetchPractice()} disabled={practiceLoading}>
              <Sparkles className="size-3 mr-1" /> New set
            </Button>
            <Button variant="ghost" size="sm" onClick={() => { setPromptIdx(promptIdx + 1); setResult(null); setTranscript(""); }}>
              <RefreshCw className="size-3 mr-1" /> Next
            </Button>
          </div>
        </div>
        <div className="text-2xl font-semibold">{current.text}</div>
        <div className="text-sm text-muted-foreground mt-1">{current.translation}</div>
        <div className="text-sm mt-2"><span className="text-muted-foreground">Pronunciation:</span> <span className="font-mono">/{current.pronunciation}/</span></div>
        {current.tip && <div className="text-xs text-muted-foreground mt-1">{current.tip}</div>}
        <Button size="sm" variant="ghost" onClick={() => speak(current.text)} className="mt-2"><Volume2 className="size-4 mr-1" /> Hear it</Button>
      </Card>

      <Card className="p-6 text-center">
        {!supported && <p className="text-sm text-destructive mb-4">Browser doesn't support speech recognition. Use Chrome.</p>}
        <button onClick={recording ? stop : start} disabled={!supported}
          className={`size-24 rounded-full grid place-items-center mx-auto transition shadow-glow ${recording ? "bg-destructive text-destructive-foreground animate-pulse" : "bg-hero-gradient text-primary-foreground"}`}>
          {recording ? <Square className="size-8" /> : <Mic className="size-8" />}
        </button>
        <div className="mt-3 text-sm text-muted-foreground">{recording ? "Listening… tap to stop" : "Tap to record"}</div>
        {transcript && (
          <div className="mt-5 text-left p-4 rounded-lg bg-muted">
            <div className="text-xs uppercase tracking-wider text-muted-foreground mb-1">You said</div>
            <div>{transcript}</div>
          </div>
        )}
        {transcript && !recording && (
          <Button onClick={() => submit.mutate()} disabled={submit.isPending} className="mt-4 bg-hero-gradient text-primary-foreground border-0">
            {submit.isPending ? "Analyzing…" : "Get feedback"}
          </Button>
        )}
      </Card>

      {result && (
        <Card className="p-6 space-y-4">
          <div className="text-center">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">Overall</div>
            <div className="text-5xl font-bold text-gradient">{result.overall}</div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {([["pronunciation", "Pronunciation"], ["fluency", "Fluency"], ["accuracy", "Accuracy"], ["grammar", "Grammar"]] as const).map(([k, l]) => (
              <div key={k}>
                <div className="flex justify-between text-sm"><span>{l}</span><span className="text-muted-foreground">{result[k]}</span></div>
                <Progress value={result[k]} className="h-2 mt-1" />
              </div>
            ))}
          </div>
          <div>
            <div className="font-semibold mb-1">Strengths</div>
            <ul className="list-disc pl-5 text-sm space-y-1">{result.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
          </div>
          <div>
            <div className="font-semibold mb-1">To improve</div>
            <ul className="list-disc pl-5 text-sm space-y-1">{result.improvements.map((s, i) => <li key={i}>{s}</li>)}</ul>
          </div>
          <div className="p-3 rounded-lg bg-primary-soft/50">
            <div className="text-xs uppercase tracking-wider text-muted-foreground mb-1">Corrected</div>
            <div className="font-medium">{result.corrected}</div>
            <Button size="sm" variant="ghost" onClick={() => speak(result.corrected)} className="mt-1"><Volume2 className="size-4 mr-1" /> Hear it</Button>
          </div>
          <p className="text-sm">{result.feedback}</p>
        </Card>
      )}
    </div>
  );
}
