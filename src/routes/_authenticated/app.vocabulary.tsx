import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { listDueVocab, reviewVocab, addVocabBatch } from "@/lib/learn.functions";
import { aiGenerateVocab } from "@/lib/ai.functions";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sparkles, Library } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/app/vocabulary")({
  head: () => ({ meta: [{ title: "Vocabulary — LanguageMentor AI" }] }),
  component: VocabPage,
});

function VocabPage() {
  const qc = useQueryClient();
  const fetchDue = useServerFn(listDueVocab);
  const reviewFn = useServerFn(reviewVocab);
  const genFn = useServerFn(aiGenerateVocab);
  const addFn = useServerFn(addVocabBatch);

  const { data: due = [], refetch } = useQuery({ queryKey: ["vocab-due"], queryFn: () => fetchDue() });
  const [idx, setIdx] = useState(0);
  const [show, setShow] = useState(false);
  const [topic, setTopic] = useState("");

  const review = useMutation({
    mutationFn: (q: number) => reviewFn({ data: { id: due[idx].id, quality: q } }),
    onSuccess: () => { setShow(false); if (idx + 1 >= due.length) { setIdx(0); refetch(); qc.invalidateQueries({ queryKey: ["dashboard"] }); } else setIdx(idx + 1); },
  });

  const gen = useMutation({
    mutationFn: (t: string) => genFn({ data: { topic: t, count: 8 } }),
    onSuccess: async (res) => { await addFn({ data: { words: res.words } }); toast.success(`Added ${res.words.length} words`); refetch(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const card = due[idx];

  return (
    <div className="p-6 md:p-10 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Vocabulary</h1>
        <p className="text-muted-foreground">Smart spaced repetition. Review what you've learned and add new words.</p>
      </div>

      <Card className="p-5">
        <div className="flex gap-2 flex-wrap items-center">
          <Sparkles className="size-4 text-primary" />
          <Input placeholder="Add words by topic (e.g. 'kitchen')" value={topic} onChange={(e) => setTopic(e.target.value)} className="flex-1 min-w-[180px]" />
          <Button onClick={() => topic && gen.mutate(topic)} disabled={gen.isPending || !topic} className="bg-hero-gradient text-primary-foreground border-0">
            {gen.isPending ? "Generating…" : "Generate"}
          </Button>
        </div>
      </Card>

      {due.length === 0 ? (
        <Card className="p-10 text-center bg-card-gradient border-0">
          <Library className="size-8 mx-auto text-primary mb-2" />
          <h2 className="text-xl font-semibold">All caught up!</h2>
          <p className="text-muted-foreground mt-1">No words due. Generate a new set above to keep learning.</p>
        </Card>
      ) : card ? (
        <Card className="p-10 text-center">
          <div className="text-xs uppercase tracking-wider text-muted-foreground mb-4">{idx + 1} / {due.length}</div>
          <div className="text-4xl font-bold mb-1">{card.word}</div>
          {card.pronunciation && <div className="text-sm text-muted-foreground mb-3">/{card.pronunciation}/</div>}
          {show ? (
            <>
              <div className="text-xl mt-3">{card.translation}</div>
              {card.example && <div className="text-sm text-muted-foreground mt-3 italic">{card.example}</div>}
              <div className="grid grid-cols-4 gap-2 mt-8">
                <Button variant="outline" onClick={() => review.mutate(0)} disabled={review.isPending}>Again</Button>
                <Button variant="outline" onClick={() => review.mutate(3)} disabled={review.isPending}>Hard</Button>
                <Button onClick={() => review.mutate(4)} disabled={review.isPending} className="bg-primary">Good</Button>
                <Button onClick={() => review.mutate(5)} disabled={review.isPending} className="bg-success text-success-foreground">Easy</Button>
              </div>
            </>
          ) : (
            <Button size="lg" onClick={() => setShow(true)} className="mt-6 bg-hero-gradient text-primary-foreground border-0">Show answer</Button>
          )}
        </Card>
      ) : null}
    </div>
  );
}
