import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { aiGenerateLesson } from "@/lib/ai.functions";
import { recordProgress } from "@/lib/learn.functions";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sparkles, RefreshCw, Check, X } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/app/lessons")({
  head: () => ({ meta: [{ title: "Lessons — LanguageMentor AI" }] }),
  component: LessonsPage,
});

type Lesson = Awaited<ReturnType<typeof aiGenerateLesson>>;

function LessonsPage() {
  const gen = useServerFn(aiGenerateLesson);
  const record = useServerFn(recordProgress);
  const [topic, setTopic] = useState("");
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);

  const mut = useMutation({
    mutationFn: (t?: string) => gen({ data: { topic: t || undefined } }),
    onSuccess: (l) => { setLesson(l); setAnswers([]); setSubmitted(false); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  async function submitQuiz() {
    if (!lesson) return;
    const correct = lesson.quiz.reduce((acc, q, i) => acc + (answers[i] === q.answerIndex ? 1 : 0), 0);
    const score = Math.round((correct / lesson.quiz.length) * 100);
    setSubmitted(true);
    await record({ data: { module: "lesson", score, meta: { title: lesson.title } } });
    toast.success(`Lesson complete — ${score}%`);
  }

  return (
    <div className="p-6 md:p-10 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Lessons</h1>
          <p className="text-muted-foreground">AI-generated, just for you.</p>
        </div>
      </div>

      <Card className="p-5">
        <div className="flex gap-2 flex-wrap">
          <Input placeholder="Topic (optional, e.g. 'ordering coffee')" value={topic} onChange={(e) => setTopic(e.target.value)} className="flex-1 min-w-[200px]" />
          <Button onClick={() => mut.mutate(topic)} disabled={mut.isPending} className="bg-hero-gradient text-primary-foreground border-0">
            {mut.isPending ? <RefreshCw className="size-4 animate-spin" /> : <Sparkles className="size-4 mr-1" />}
            {mut.isPending ? "Generating…" : "Generate lesson"}
          </Button>
        </div>
      </Card>

      {lesson && (
        <div className="space-y-5">
          <Card className="p-6">
            <h2 className="text-2xl font-bold">{lesson.title}</h2>
            <p className="text-muted-foreground mt-2">{lesson.intro}</p>
          </Card>

          <Card className="p-6">
            <h3 className="font-semibold mb-3">Vocabulary</h3>
            <div className="grid sm:grid-cols-2 gap-2">
              {lesson.vocabulary.map((v) => (
                <div key={v.word} className="p-3 rounded-lg bg-primary-soft/50">
                  <div className="font-medium">{v.word}</div>
                  <div className="text-sm text-muted-foreground">{v.translation}</div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="font-semibold">Grammar: {lesson.grammar.topic}</h3>
            <p className="mt-2 whitespace-pre-wrap">{lesson.grammar.explanation}</p>
            <ul className="mt-3 space-y-1 list-disc pl-5 text-sm">
              {lesson.grammar.examples.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          </Card>

          <Card className="p-6">
            <h3 className="font-semibold mb-2">Reading</h3>
            <p className="whitespace-pre-wrap leading-relaxed">{lesson.reading}</p>
          </Card>

          <Card className="p-6">
            <h3 className="font-semibold mb-4">Quiz</h3>
            <div className="space-y-5">
              {lesson.quiz.map((q, i) => (
                <div key={i}>
                  <div className="font-medium mb-2">{i + 1}. {q.question}</div>
                  <div className="grid gap-2">
                    {q.choices.map((c, ci) => {
                      const chosen = answers[i] === ci;
                      const correct = submitted && ci === q.answerIndex;
                      const wrong = submitted && chosen && ci !== q.answerIndex;
                      return (
                        <button key={ci} disabled={submitted} onClick={() => { const a = [...answers]; a[i] = ci; setAnswers(a); }}
                          className={`px-3 py-2 rounded-lg border text-left text-sm flex items-center gap-2 transition
                            ${correct ? "border-success bg-success/10" : wrong ? "border-destructive bg-destructive/10" : chosen ? "border-primary bg-primary-soft" : "border-border hover:border-primary/40"}`}>
                          {submitted && correct && <Check className="size-4 text-success" />}
                          {submitted && wrong && <X className="size-4 text-destructive" />}
                          {c}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            {!submitted ? (
              <Button onClick={submitQuiz} disabled={answers.filter((a) => a !== undefined).length < lesson.quiz.length} className="mt-5 bg-hero-gradient text-primary-foreground border-0">
                Submit quiz
              </Button>
            ) : (
              <Button onClick={() => mut.mutate(topic)} variant="outline" className="mt-5">Next lesson</Button>
            )}
          </Card>
        </div>
      )}

      {!lesson && !mut.isPending && (
        <Card className="p-10 text-center bg-card-gradient border-0">
          <Sparkles className="size-8 mx-auto text-primary mb-3" />
          <h2 className="text-xl font-semibold">Ready when you are.</h2>
          <p className="text-muted-foreground mt-1">Enter a topic or just generate one — Mentor will build a complete lesson with vocab, grammar, reading, and a quiz.</p>
        </Card>
      )}
    </div>
  );
}
