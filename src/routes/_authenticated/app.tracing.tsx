import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { aiAlphabet, aiTracingFeedback } from "@/lib/ai.functions";
import { getProfile } from "@/lib/learn.functions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Eraser, Undo2, Send, Sparkles, PenTool, CheckCircle2, AlertCircle } from "lucide-react";

export const Route = createFileRoute("/_authenticated/app/tracing")({
  head: () => ({ meta: [{ title: "Writing Tracing — LanguageMentor AI" }] }),
  component: TracingPage,
});

const SIZE = 360;

function TracingPage() {
  const fetchProfile = useServerFn(getProfile);
  const fetchAlphabet = useServerFn(aiAlphabet);
  const submitTrace = useServerFn(aiTracingFeedback);

  const { data: profile } = useQuery({ queryKey: ["profile"], queryFn: () => fetchProfile() });
  const { data: alphabet, isLoading } = useQuery({
    queryKey: ["alphabet", profile?.target_language],
    queryFn: () => fetchAlphabet(),
    enabled: !!profile?.target_language,
    staleTime: 1000 * 60 * 60,
  });

  const [idx, setIdx] = useState(0);
  const [brush, setBrush] = useState(8);
  const [showGuide, setShowGuide] = useState(true);
  const inkRef = useRef<HTMLCanvasElement | null>(null);
  const guideRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const strokes = useRef<ImageData[]>([]);

  const current = alphabet?.letters?.[idx];

  // draw guide character
  useEffect(() => {
    const c = guideRef.current;
    if (!c || !current) return;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, SIZE, SIZE);
    if (!showGuide) return;
    ctx.fillStyle = "rgba(120,120,140,0.18)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `bold 260px ui-sans-serif, system-ui, "Noto Sans", "Apple Color Emoji"`;
    ctx.fillText(current.letter, SIZE / 2, SIZE / 2 + 8);
    // crosshair
    ctx.strokeStyle = "rgba(120,120,140,0.18)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(SIZE / 2, 0); ctx.lineTo(SIZE / 2, SIZE);
    ctx.moveTo(0, SIZE / 2); ctx.lineTo(SIZE, SIZE / 2);
    ctx.stroke();
  }, [current, showGuide]);

  // init ink canvas
  useEffect(() => {
    const c = inkRef.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, SIZE, SIZE);
    strokes.current = [];
  }, [idx]);

  function pos(e: React.PointerEvent) {
    const c = inkRef.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * SIZE, y: ((e.clientY - r.top) / r.height) * SIZE };
  }
  function down(e: React.PointerEvent) {
    e.preventDefault();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const ctx = inkRef.current!.getContext("2d")!;
    strokes.current.push(ctx.getImageData(0, 0, SIZE, SIZE));
    drawing.current = true;
    last.current = pos(e);
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(last.current.x, last.current.y, brush / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  function move(e: React.PointerEvent) {
    if (!drawing.current) return;
    const p = pos(e);
    const ctx = inkRef.current!.getContext("2d")!;
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = brush;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(last.current!.x, last.current!.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
  }
  function up() {
    drawing.current = false;
    last.current = null;
  }
  function undo() {
    const ctx = inkRef.current!.getContext("2d")!;
    const prev = strokes.current.pop();
    if (prev) ctx.putImageData(prev, 0, 0);
    else ctx.clearRect(0, 0, SIZE, SIZE);
  }
  function clear() {
    inkRef.current!.getContext("2d")!.clearRect(0, 0, SIZE, SIZE);
    strokes.current = [];
  }

  function composite(): string {
    const out = document.createElement("canvas");
    out.width = SIZE; out.height = SIZE;
    const ctx = out.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, SIZE, SIZE);
    if (guideRef.current) ctx.drawImage(guideRef.current, 0, 0);
    if (inkRef.current) ctx.drawImage(inkRef.current, 0, 0);
    return out.toDataURL("image/png");
  }

  const mutation = useMutation({
    mutationFn: () => submitTrace({ data: {
      letter: current!.letter,
      stroke_guide: current!.stroke_guide,
      image_data_url: composite(),
    }}),
  });

  return (
    <div className="p-6 md:p-10 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><PenTool className="size-7 text-primary" /> Writing Tracing</h1>
        <p className="text-muted-foreground">Trace the faint character, then submit your drawing for AI feedback on shape, proportions, and stroke quality.</p>
      </div>

      {isLoading || !alphabet ? (
        <Card className="p-10 text-center"><Sparkles className="size-6 mx-auto text-primary animate-pulse" /><div className="mt-2 text-muted-foreground">Loading alphabet…</div></Card>
      ) : (
        <div className="grid lg:grid-cols-[1fr_360px] gap-6">
          <Card className="p-5 space-y-4">
            <div className="flex flex-wrap gap-2">
              {alphabet.letters.map((l, i) => (
                <button
                  key={i}
                  onClick={() => { setIdx(i); mutation.reset(); }}
                  className={`size-10 rounded-md border text-lg font-semibold transition ${i === idx ? "bg-primary text-primary-foreground border-primary" : "bg-card hover:bg-accent"}`}
                >{l.letter}</button>
              ))}
            </div>

            <div className="flex items-end justify-between gap-4 flex-wrap">
              <div>
                <div className="text-sm text-muted-foreground">Now tracing</div>
                <div className="text-2xl font-bold">{current?.letter} <span className="text-base font-normal text-muted-foreground">— {current?.name}</span></div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setShowGuide((s) => !s)}>{showGuide ? "Hide" : "Show"} guide</Button>
                <Button variant="outline" size="sm" onClick={undo}><Undo2 className="size-4 mr-1" />Undo</Button>
                <Button variant="outline" size="sm" onClick={clear}><Eraser className="size-4 mr-1" />Clear</Button>
              </div>
            </div>

            <div className="flex justify-center">
              <div className="relative rounded-xl border-2 border-dashed bg-white shadow-soft" style={{ width: SIZE, height: SIZE }}>
                <canvas ref={guideRef} width={SIZE} height={SIZE} className="absolute inset-0 pointer-events-none" />
                <canvas
                  ref={inkRef}
                  width={SIZE}
                  height={SIZE}
                  className="absolute inset-0 touch-none cursor-crosshair"
                  onPointerDown={down}
                  onPointerMove={move}
                  onPointerUp={up}
                  onPointerLeave={up}
                  onPointerCancel={up}
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground w-16">Brush</span>
              <Slider value={[brush]} min={2} max={24} step={1} onValueChange={(v) => setBrush(v[0])} className="max-w-xs" />
              <span className="text-xs tabular-nums w-8">{brush}px</span>
              <div className="flex-1" />
              <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
                <Send className="size-4 mr-1" /> {mutation.isPending ? "Scoring…" : "Submit for feedback"}
              </Button>
            </div>
          </Card>

          <div className="space-y-4">
            <Card className="p-5 bg-card-gradient border-0">
              <div className="text-xs uppercase tracking-wider text-muted-foreground mb-1 flex items-center gap-1"><PenTool className="size-3" /> Stroke guide</div>
              <p className="text-sm leading-relaxed">{current?.stroke_guide}</p>
              <div className="mt-3 text-sm">
                <div><span className="text-muted-foreground">Sound:</span> /{current?.sound}/</div>
                <div><span className="text-muted-foreground">Example:</span> <span className="font-medium">{current?.example_word}</span> — <span className="text-muted-foreground">{current?.example_translation}</span></div>
              </div>
            </Card>

            {mutation.data && (
              <Card className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-sm text-muted-foreground">AI Feedback</div>
                  <div className={`text-2xl font-bold ${mutation.data.score >= 75 ? "text-emerald-600" : mutation.data.score >= 50 ? "text-amber-600" : "text-rose-600"}`}>{mutation.data.score}</div>
                </div>
                <p className="text-sm">{mutation.data.verdict}</p>
                {mutation.data.strengths?.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold text-emerald-700 mb-1 flex items-center gap-1"><CheckCircle2 className="size-3" /> Strengths</div>
                    <ul className="text-sm list-disc pl-5 space-y-0.5">{mutation.data.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
                  </div>
                )}
                {mutation.data.improvements?.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold text-amber-700 mb-1 flex items-center gap-1"><AlertCircle className="size-3" /> Improve</div>
                    <ul className="text-sm list-disc pl-5 space-y-0.5">{mutation.data.improvements.map((s, i) => <li key={i}>{s}</li>)}</ul>
                  </div>
                )}
                <div className="p-3 rounded-lg bg-primary-soft/40 text-sm"><span className="font-semibold">Next: </span>{mutation.data.next_tip}</div>
              </Card>
            )}

            {mutation.isError && (
              <Card className="p-4 border-rose-300 text-sm text-rose-700">Couldn't score that drawing. Try again.</Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
