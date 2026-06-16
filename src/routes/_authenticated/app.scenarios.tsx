import { createFileRoute } from "@tanstack/react-router";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useServerFn } from "@tanstack/react-start";
import { getProfile, recordProgress } from "@/lib/learn.functions";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { SCENARIOS } from "@/lib/languages";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/_authenticated/app/scenarios")({
  head: () => ({ meta: [{ title: "Scenarios — LanguageMentor AI" }] }),
  component: ScenariosPage,
});

function ScenariosPage() {
  const [active, setActive] = useState<string | null>(null);
  if (active) return <ScenarioRoom scenarioKey={active} onBack={() => setActive(null)} />;
  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Real-world scenarios</h1>
        <p className="text-muted-foreground">Practice the conversations you'll actually have. The AI plays the other person.</p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {SCENARIOS.map((s) => (
          <button key={s.key} onClick={() => setActive(s.key)} className="text-left">
            <Card className="p-5 hover:shadow-glow hover:border-primary/40 transition h-full">
              <div className="text-3xl mb-2">{s.emoji}</div>
              <div className="font-semibold">{s.title}</div>
              <div className="text-sm text-muted-foreground mt-1">{s.desc}</div>
            </Card>
          </button>
        ))}
      </div>
    </div>
  );
}

function ScenarioRoom({ scenarioKey, onBack }: { scenarioKey: string; onBack: () => void }) {
  const scen = SCENARIOS.find((s) => s.key === scenarioKey)!;
  const fetchProfile = useServerFn(getProfile);
  const record = useServerFn(recordProgress);
  const { data: profile } = useQuery({ queryKey: ["profile"], queryFn: () => fetchProfile() });

  const transport = useRef(new DefaultChatTransport({
    api: "/api/chat",
    prepareSendMessagesRequest({ messages }) {
      return { body: { messages, mode: "scenario", scenarioKey, nativeLanguage: profile?.native_language, targetLanguage: profile?.target_language, level: profile?.level } };
    },
  })).current;

  const { messages, sendMessage, status } = useChat({ transport });
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, status]);

  // kick off scenario
  useEffect(() => { if (messages.length === 0 && profile) sendMessage({ text: "(Start the scenario as the other character. Greet me first.)" }); }, [profile]);

  const busy = status === "submitted" || status === "streaming";

  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    const t = input.trim();
    if (!t || busy) return;
    setInput("");
    await sendMessage({ text: t });
  }

  async function endSession() {
    const userMsgs = messages.filter((m) => m.role === "user").length;
    const score = Math.min(100, 40 + userMsgs * 10);
    await record({ data: { module: "speaking", score, meta: { scenario: scenarioKey, turns: userMsgs } } });
    onBack();
  }

  return (
    <div className="h-[100dvh] flex flex-col">
      <header className="border-b px-6 h-16 flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onBack}><ArrowLeft className="size-4" /></Button>
        <div className="text-2xl">{scen.emoji}</div>
        <div className="flex-1">
          <div className="font-semibold">{scen.title}</div>
          <div className="text-xs text-muted-foreground">{scen.desc}</div>
        </div>
        <Button variant="outline" size="sm" onClick={endSession}>End & save</Button>
      </header>
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-2xl mx-auto space-y-3">
          {messages.filter((m) => !m.parts.some((p) => p.type === "text" && p.text.startsWith("(Start"))).map((m) => {
            const text = m.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
            if (m.role === "user" && text.startsWith("(Start")) return null;
            return (
              <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                {m.role === "assistant" ? (
                  <div className="max-w-[80%] whitespace-pre-wrap leading-relaxed">{text}</div>
                ) : (
                  <Card className="max-w-[80%] p-3 bg-primary text-primary-foreground border-0 whitespace-pre-wrap">{text}</Card>
                )}
              </div>
            );
          })}
          {status === "submitted" && <div className="text-muted-foreground text-sm">…</div>}
          <div ref={endRef} />
        </div>
      </div>
      <form onSubmit={submit} className="border-t p-4">
        <div className="max-w-2xl mx-auto flex gap-2">
          <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder={`Reply in ${profile?.target_language ?? "your target language"}…`} disabled={busy} />
          <Button type="submit" disabled={busy || !input.trim()} className="bg-hero-gradient text-primary-foreground border-0"><Send className="size-4" /></Button>
        </div>
      </form>
    </div>
  );
}
