import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { aiAssessmentQuestions, aiRunAssessment } from "@/lib/ai.functions";
import { recordProgress } from "@/lib/learn.functions";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { GraduationCap, Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/app/assessment")({
  head: () => ({ meta: [{ title: "Level Assessment — LanguageMentor AI" }] }),
  component: AssessmentPage,
});

type Result = Awaited<ReturnType<typeof aiRunAssessment>>;

function AssessmentPage() {
  const fetchQs = useServerFn(aiAssessmentQuestions);
  const runAssess = useServerFn(aiRunAssessment);
  const record = useServerFn(recordProgress);

  const [started, setStarted] = useState(false);
  const [answers, setAnswers] = useState<string[]>([]);
  const [result, setResult] = useState<Result | null>(null);

  const qs = useQuery({ queryKey: ["assessment-qs"], queryFn: () => fetchQs(), enabled: started });

  const submit = useMutation({
    mutationFn: () => runAssess({ data: { answers: qs.data!.questions.map((q, i) => ({ q: q.prompt, a: answers[i] ?? "" })) } }),
    onSuccess: async (r) => {
      setResult(r);
      await record({ data: { module: "assessment", score: r.overall_score, meta: { cefr: r.cefr_level } } });
    },
  });

  if (!started) {
    return (
      <div className="p-6 md:p-10 max-w-2xl mx-auto">
        <Card className="p-10 text-center bg-card-gradient border-0">
          <GraduationCap className="size-10 mx-auto text-primary mb-3" />
          <h1 className="text-3xl font-bold">Level Assessment</h1>
          <p className="text-muted-foreground mt-2">8 questions across grammar, vocabulary, reading and writing. Takes ~5 minutes. Get your CEFR level (A1 to C2) and a personalized plan.</p>
          <Button size="lg" onClick={() => setStarted(true)} className="mt-6 bg-hero-gradient text-primary-foreground border-0 shadow-glow">Start assessment</Button>
        </Card>
      </div>
    );
  }

  if (result) {
    return (
      <div className="p-6 md:p-10 max-w-2xl mx-auto space-y-5">
        <Card className="p-8 text-center bg-hero-gradient text-primary-foreground border-0 shadow-glow">
          <div className="opacity-80 text-sm uppercase tracking-wider">Your level</div>
          <div className="text-7xl font-black mt-1">{result.cefr_level}</div>
          <div className="mt-2 opacity-90">Overall score: {result.overall_score}/100</div>
        </Card>
        <Card className="p-6 space-y-3">
          {(["grammar", "vocabulary", "reading", "writing"] as const).map((k) => (
            <div key={k}>
              <div className="flex justify-between text-sm capitalize"><span>{k}</span><span className="text-muted-foreground">{result.scores[k]}</span></div>
              <Progress value={result.scores[k]} className="h-2 mt-1" />
            </div>
          ))}
        </Card>
        <Card className="p-6">
          <h3 className="font-semibold mb-2">Summary</h3>
          <p>{result.summary}</p>
          <h3 className="font-semibold mt-4 mb-2">Next steps</h3>
          <ul className="list-disc pl-5 space-y-1 text-sm">{result.next_steps.map((s, i) => <li key={i}>{s}</li>)}</ul>
        </Card>
      </div>
    );
  }

  if (qs.isLoading || !qs.data) {
    return <div className="p-10 text-center"><Sparkles className="size-6 mx-auto text-primary animate-pulse" /><div className="mt-2 text-muted-foreground">Generating your assessment…</div></div>;
  }

  const filled = qs.data.questions.every((_, i) => (answers[i] ?? "").trim().length > 0);

  return (
    <div className="p-6 md:p-10 max-w-2xl mx-auto space-y-5">
      <h1 className="text-3xl font-bold">Assessment</h1>
      {qs.data.questions.map((q, i) => (
        <Card key={i} className="p-5">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">{q.kind.replace("_", " ")}</div>
          <div className="font-medium mt-1 mb-3">{i + 1}. {q.prompt}</div>
          {q.kind === "multiple_choice" && q.choices ? (
            <div className="grid gap-2">
              {q.choices.map((c) => (
                <button key={c} onClick={() => { const a = [...answers]; a[i] = c; setAnswers(a); }}
                  className={`px-3 py-2 rounded-lg border text-left text-sm ${answers[i] === c ? "border-primary bg-primary-soft" : "border-border hover:border-primary/40"}`}>
                  {c}
                </button>
              ))}
            </div>
          ) : (
            <Textarea value={answers[i] ?? ""} onChange={(e) => { const a = [...answers]; a[i] = e.target.value; setAnswers(a); }} placeholder="Your answer…" />
          )}
        </Card>
      ))}
      <Button size="lg" disabled={!filled || submit.isPending} onClick={() => submit.mutate()} className="w-full bg-hero-gradient text-primary-foreground border-0 shadow-glow">
        {submit.isPending ? "Evaluating…" : "Submit assessment"}
      </Button>
    </div>
  );
}
