import { createFileRoute } from "@tanstack/react-router";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useServerFn } from "@tanstack/react-start";
import { getProfile } from "@/lib/learn.functions";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Send, Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/app/tutor")({
  head: () => ({ meta: [{ title: "AI Tutor — LanguageMentor AI" }] }),
  component: TutorPage,
});

function TutorPage() {
  const fetchProfile = useServerFn(getProfile);
  const { data: profile } = useQuery({ queryKey: ["profile"], queryFn: () => fetchProfile() });

  const transport = useRef(new DefaultChatTransport({
    api: "/api/chat",
    prepareSendMessagesRequest({ messages }) {
      return { body: { messages, mode: "tutor", nativeLanguage: profile?.native_language, targetLanguage: profile?.target_language, level: profile?.level } };
    },
  })).current;

  const { messages, sendMessage, status } = useChat({ transport });
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, status]);
  useEffect(() => { taRef.current?.focus(); }, []);

  const busy = status === "submitted" || status === "streaming";

  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    await sendMessage({ text });
    taRef.current?.focus();
  }

  const suggestions = [
    `Teach me 5 useful ${profile?.target_language ?? "Spanish"} phrases for ${profile?.goal ?? "travel"}.`,
    `Explain present-tense verbs with examples.`,
    `Quiz me on what I learned yesterday.`,
    `Correct this sentence I wrote: …`,
  ];

  return (
    <div className="h-[100dvh] flex flex-col">
      <header className="border-b px-6 h-16 flex items-center gap-3">
        <div className="size-9 rounded-xl bg-hero-gradient grid place-items-center text-primary-foreground"><Sparkles className="size-4" /></div>
        <div>
          <div className="font-semibold leading-tight">Mentor</div>
          <div className="text-xs text-muted-foreground">{profile?.target_language} tutor • explains in {profile?.native_language}</div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-3xl mx-auto space-y-4">
          {messages.length === 0 && (
            <div className="text-center py-10">
              <div className="size-14 mx-auto rounded-2xl bg-hero-gradient grid place-items-center text-primary-foreground mb-4"><Sparkles className="size-6" /></div>
              <h2 className="text-2xl font-bold">Hi! I'm Mentor.</h2>
              <p className="text-muted-foreground mt-1">Ask me anything about {profile?.target_language}. I'll explain in {profile?.native_language}.</p>
              <div className="grid sm:grid-cols-2 gap-2 mt-6 max-w-xl mx-auto">
                {suggestions.map((s) => (
                  <button key={s} onClick={() => sendMessage({ text: s })} className="p-3 rounded-xl border text-sm text-left hover:border-primary/40 hover:bg-primary-soft/40 transition">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m) => {
            const text = m.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
            return (
              <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                {m.role === "assistant" ? (
                  <div className="max-w-[80%] text-foreground whitespace-pre-wrap leading-relaxed">{text}</div>
                ) : (
                  <Card className="max-w-[80%] p-3 bg-primary text-primary-foreground border-0 whitespace-pre-wrap">{text}</Card>
                )}
              </div>
            );
          })}
          {status === "submitted" && <div className="text-muted-foreground text-sm">Mentor is thinking…</div>}
          <div ref={endRef} />
        </div>
      </div>

      <form onSubmit={submit} className="border-t p-4 bg-background">
        <div className="max-w-3xl mx-auto flex items-end gap-2">
          <Textarea
            ref={taRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
            placeholder={`Ask Mentor anything about ${profile?.target_language ?? "your target language"}…`}
            className="flex-1 min-h-[52px] max-h-40 resize-none"
            disabled={busy}
          />
          <Button type="submit" disabled={busy || !input.trim()} className="bg-hero-gradient text-primary-foreground border-0 shadow-glow h-[52px] px-4">
            <Send className="size-4" />
          </Button>
        </div>
      </form>
    </div>
  );
}
