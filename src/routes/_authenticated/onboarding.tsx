import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useServerFn } from "@tanstack/react-start";
import { completeOnboarding, getProfile } from "@/lib/learn.functions";
import { useQuery, useMutation } from "@tanstack/react-query";
import { LANGUAGES, LEVELS, GOALS, TIME_COMMITMENTS } from "@/lib/languages";
import { Sparkles, ArrowRight, Check } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({ meta: [{ title: "Set up your plan — LanguageMentor AI" }] }),
  component: OnboardingPage,
});

function OnboardingPage() {
  const navigate = useNavigate();
  const fetchProfile = useServerFn(getProfile);
  const submit = useServerFn(completeOnboarding);
  const { data: profile } = useQuery({ queryKey: ["profile"], queryFn: () => fetchProfile() });

  const [step, setStep] = useState(0);
  const [native, setNative] = useState("English");
  const [target, setTarget] = useState("Spanish");
  const [level, setLevel] = useState<string>("beginner");
  const [goal, setGoal] = useState<string>("daily");
  const [time, setTime] = useState<number>(20);
  const [nativeQ, setNativeQ] = useState("");
  const [targetQ, setTargetQ] = useState("");

  const mut = useMutation({
    mutationFn: () => submit({ data: { native_language: native, target_language: target, level: level as "complete_beginner" | "beginner" | "intermediate" | "advanced", goal, time_commitment_min: time, display_name: profile?.display_name ?? undefined } }),
    onSuccess: () => { toast.success("Your plan is ready!"); navigate({ to: "/app/dashboard" }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const steps = ["Welcome", "Your language", "Target language", "Current level", "Your goal", "Daily time", "Plan"];
  const progress = ((step + 1) / steps.length) * 100;

  return (
    <div className="min-h-screen bg-background">
      <div className="h-1 bg-muted"><div className="h-full bg-hero-gradient transition-all" style={{ width: `${progress}%` }} /></div>
      <div className="container max-w-2xl mx-auto px-4 py-12">
        <div className="flex items-center gap-2 mb-8">
          <div className="size-9 rounded-xl bg-hero-gradient grid place-items-center text-primary-foreground"><Sparkles className="size-4" /></div>
          <span className="font-display font-bold">LanguageMentor AI</span>
        </div>

        {step === 0 && (
          <div className="space-y-6">
            <h1 className="text-4xl font-bold tracking-tight">Welcome{profile?.display_name ? `, ${profile.display_name}` : ""}.</h1>
            <p className="text-lg text-muted-foreground">Let's build a personal learning plan in 6 quick steps.</p>
            <Button size="lg" onClick={() => setStep(1)} className="bg-hero-gradient text-primary-foreground border-0 shadow-glow">Get started <ArrowRight className="ml-1" /></Button>
          </div>
        )}

        {step === 1 && (
          <StepCard title="What language do you currently speak?" desc="We'll explain everything in this language.">
            <Input placeholder="Search…" value={nativeQ} onChange={(e) => setNativeQ(e.target.value)} className="mb-3" />
            <LangGrid q={nativeQ} value={native} onChange={setNative} />
            <NextBtn onClick={() => setStep(2)} />
          </StepCard>
        )}

        {step === 2 && (
          <StepCard title="Which language would you like to learn?">
            <Input placeholder="Search…" value={targetQ} onChange={(e) => setTargetQ(e.target.value)} className="mb-3" />
            <LangGrid q={targetQ} value={target} onChange={setTarget} exclude={native} />
            <NextBtn onClick={() => setStep(3)} disabled={target === native} />
          </StepCard>
        )}

        {step === 3 && (
          <StepCard title="What's your current level?">
            <div className="grid gap-3">
              {LEVELS.map((l) => (
                <Choice key={l.value} selected={level === l.value} onClick={() => setLevel(l.value)} title={l.label} desc={l.desc} />
              ))}
            </div>
            <NextBtn onClick={() => setStep(4)} />
          </StepCard>
        )}

        {step === 4 && (
          <StepCard title="Why are you learning?">
            <div className="grid grid-cols-2 gap-3">
              {GOALS.map((g) => (
                <button key={g.value} onClick={() => setGoal(g.value)} className={`p-4 rounded-xl border text-left transition ${goal === g.value ? "border-primary bg-primary-soft" : "border-border hover:border-primary/40"}`}>
                  <div className="text-2xl mb-1">{g.emoji}</div>
                  <div className="font-medium">{g.label}</div>
                </button>
              ))}
            </div>
            <NextBtn onClick={() => setStep(5)} />
          </StepCard>
        )}

        {step === 5 && (
          <StepCard title="How much time per day?">
            <div className="grid grid-cols-2 gap-3">
              {TIME_COMMITMENTS.map((m) => (
                <button key={m} onClick={() => setTime(m)} className={`p-5 rounded-xl border text-left transition ${time === m ? "border-primary bg-primary-soft" : "border-border hover:border-primary/40"}`}>
                  <div className="text-2xl font-bold">{m}<span className="text-sm font-normal text-muted-foreground"> min</span></div>
                  <div className="text-sm text-muted-foreground">{m <= 10 ? "Casual" : m <= 20 ? "Regular" : m <= 30 ? "Serious" : "Intensive"}</div>
                </button>
              ))}
            </div>
            <NextBtn onClick={() => setStep(6)} />
          </StepCard>
        )}

        {step === 6 && (
          <StepCard title="Your personalized plan is ready">
            <Card className="p-6 bg-card-gradient border-0">
              <div className="grid grid-cols-2 gap-4">
                <Row k="Native" v={native} /><Row k="Target" v={target} />
                <Row k="Level" v={LEVELS.find((l) => l.value === level)?.label ?? ""} />
                <Row k="Goal" v={GOALS.find((g) => g.value === goal)?.label ?? ""} />
                <Row k="Daily" v={`${time} min`} />
                <Row k="Estimate" v={estimate(level, time)} />
              </div>
            </Card>
            <Button size="lg" disabled={mut.isPending} onClick={() => mut.mutate()} className="w-full mt-4 bg-hero-gradient text-primary-foreground border-0 shadow-glow">
              {mut.isPending ? "Building your plan…" : "Start learning"} <ArrowRight className="ml-1" />
            </Button>
          </StepCard>
        )}
      </div>
    </div>
  );
}

function StepCard({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-5">
      <div><h2 className="text-3xl font-bold tracking-tight">{title}</h2>{desc && <p className="text-muted-foreground mt-1">{desc}</p>}</div>
      {children}
    </div>
  );
}

function LangGrid({ q, value, onChange, exclude }: { q: string; value: string; onChange: (v: string) => void; exclude?: string }) {
  const filtered = LANGUAGES.filter((l) => l.toLowerCase().includes(q.toLowerCase()) && l !== exclude);
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-72 overflow-y-auto pr-1">
      {filtered.map((l) => (
        <button key={l} onClick={() => onChange(l)} className={`px-3 py-2.5 rounded-lg text-sm text-left border transition ${value === l ? "border-primary bg-primary-soft font-medium" : "border-border hover:border-primary/40"}`}>
          {l}
        </button>
      ))}
    </div>
  );
}

function Choice({ selected, onClick, title, desc }: { selected: boolean; onClick: () => void; title: string; desc: string }) {
  return (
    <button onClick={onClick} className={`p-4 rounded-xl border text-left transition flex items-start gap-3 ${selected ? "border-primary bg-primary-soft" : "border-border hover:border-primary/40"}`}>
      <div className={`size-5 rounded-full border-2 grid place-items-center mt-0.5 ${selected ? "border-primary bg-primary" : "border-muted-foreground/40"}`}>
        {selected && <Check className="size-3 text-primary-foreground" />}
      </div>
      <div><div className="font-medium">{title}</div><div className="text-sm text-muted-foreground">{desc}</div></div>
    </button>
  );
}

function NextBtn({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return <Button size="lg" disabled={disabled} onClick={onClick} className="bg-hero-gradient text-primary-foreground border-0 shadow-glow">Continue <ArrowRight className="ml-1" /></Button>;
}

function Row({ k, v }: { k: string; v: string }) { return <div><div className="text-xs uppercase tracking-wider text-muted-foreground">{k}</div><div className="font-medium text-lg">{v}</div></div>; }

function estimate(level: string, time: number) {
  const base = { complete_beginner: 18, beginner: 12, intermediate: 8, advanced: 5 }[level] ?? 12;
  const months = Math.max(2, Math.round(base * (20 / Math.max(time, 5))));
  return `~${months} months to fluency`;
}
