import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { aiAlphabet } from "@/lib/ai.functions";
import { getProfile } from "@/lib/learn.functions";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PenTool, Volume2, Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/app/alphabet")({
  head: () => ({ meta: [{ title: "Alphabet & Writing — LanguageMentor AI" }] }),
  component: AlphabetPage,
});

const LANG_CODES: Record<string, string> = {
  English: "en-US", Spanish: "es-ES", French: "fr-FR", German: "de-DE", Italian: "it-IT",
  Portuguese: "pt-PT", Dutch: "nl-NL", Russian: "ru-RU", Polish: "pl-PL", Turkish: "tr-TR",
  Arabic: "ar-SA", Hindi: "hi-IN", Marathi: "mr-IN", Bengali: "bn-IN", Tamil: "ta-IN",
  "Mandarin Chinese": "zh-CN", Japanese: "ja-JP", Korean: "ko-KR", Vietnamese: "vi-VN",
};

function AlphabetPage() {
  const fetchProfile = useServerFn(getProfile);
  const fetchAlphabet = useServerFn(aiAlphabet);
  const { data: profile } = useQuery({ queryKey: ["profile"], queryFn: () => fetchProfile() });
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["alphabet", profile?.target_language],
    queryFn: () => fetchAlphabet(),
    enabled: !!profile?.target_language,
    staleTime: 1000 * 60 * 60,
  });

  function speak(text: string) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LANG_CODES[profile?.target_language ?? "English"] ?? "en-US";
    window.speechSynthesis.speak(u);
  }

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Alphabet & Writing</h1>
          <p className="text-muted-foreground">Learn every character of {profile?.target_language ?? "your target language"}: name, sound, and how to write it.</p>
        </div>
        <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
          <Sparkles className="size-4 mr-1" /> {isFetching ? "Loading…" : "Refresh"}
        </Button>
      </div>

      {isLoading || !data ? (
        <Card className="p-10 text-center">
          <Sparkles className="size-6 mx-auto text-primary animate-pulse" />
          <div className="mt-2 text-muted-foreground">Generating the {profile?.target_language} alphabet…</div>
        </Card>
      ) : (
        <>
          <Card className="p-5 bg-card-gradient border-0">
            <div className="font-semibold">{data.script_name}</div>
            <p className="text-sm text-muted-foreground mt-1">{data.notes}</p>
          </Card>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.letters.map((l, i) => (
              <Card key={i} className="p-5">
                <div className="flex items-start justify-between">
                  <div className="text-5xl font-bold leading-none">{l.letter}</div>
                  <Button size="icon" variant="ghost" onClick={() => speak(l.example_word || l.letter)}>
                    <Volume2 className="size-4" />
                  </Button>
                </div>
                <div className="mt-3 text-sm">
                  <div><span className="text-muted-foreground">Name:</span> {l.name}</div>
                  <div><span className="text-muted-foreground">Sound:</span> /{l.sound}/</div>
                  <div className="mt-2"><span className="text-muted-foreground">Example:</span> <span className="font-medium">{l.example_word}</span> <span className="text-muted-foreground">— {l.example_translation}</span></div>
                </div>
                <div className="mt-3 p-3 rounded-lg bg-primary-soft/40 text-sm">
                  <div className="flex items-center gap-1 text-xs uppercase tracking-wider text-muted-foreground mb-1"><PenTool className="size-3" /> How to write</div>
                  {l.stroke_guide}
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
