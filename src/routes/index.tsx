import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Sparkles, Mic, MessageSquare, BookOpen, Trophy, Globe, Brain } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "LanguageMentor AI — Your private AI language teacher" },
      { name: "description", content: "Learn any language with a personal AI tutor. Speaking, listening, grammar, vocabulary, and real-world roleplay — all adapted to your level and goals." },
      { property: "og:title", content: "LanguageMentor AI" },
      { property: "og:description", content: "Your private AI teacher for any language — available 24/7." },
    ],
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-border/60 bg-background/80 backdrop-blur sticky top-0 z-50">
        <div className="container max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="size-9 rounded-xl bg-hero-gradient grid place-items-center text-primary-foreground"><Sparkles className="size-4" /></div>
            <span className="font-display font-bold">LanguageMentor AI</span>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/auth"><Button variant="ghost">Sign in</Button></Link>
            <Link to="/auth"><Button className="bg-hero-gradient text-primary-foreground border-0 shadow-glow">Get started</Button></Link>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-hero-gradient opacity-[0.08]" />
        <div className="container max-w-6xl mx-auto px-4 py-24 md:py-32 relative">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground mb-6">
              <span className="size-1.5 rounded-full bg-success" /> AI tutor, available 24/7
            </div>
            <h1 className="text-5xl md:text-7xl font-bold tracking-tight leading-[1.05]">
              Learn any language with your <span className="text-gradient">personal AI teacher</span>.
            </h1>
            <p className="mt-6 text-lg text-muted-foreground max-w-2xl">
              Speak, listen, read, write — explained in your native language and adapted to your level, your goals,
              and the way you actually learn. From your first word to fluent conversation.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/auth"><Button size="lg" className="bg-hero-gradient text-primary-foreground border-0 shadow-glow h-12 px-6">Start learning free</Button></Link>
              <Link to="/auth"><Button size="lg" variant="outline" className="h-12 px-6">I already have an account</Button></Link>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              <span>• 40+ languages</span><span>• CEFR A1–C2 assessments</span><span>• Real-time speech feedback</span>
            </div>
          </div>
        </div>
      </section>

      <section className="container max-w-6xl mx-auto px-4 py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-3xl md:text-4xl font-bold">Everything a great teacher does — instantly.</h2>
          <p className="mt-3 text-muted-foreground">Personalized lessons, conversational practice, and honest feedback on every skill.</p>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            { icon: MessageSquare, title: "AI Tutor that knows you", desc: "Explains in your native language. Remembers your weak spots. Adapts every lesson." },
            { icon: Mic, title: "Speak & get scored", desc: "Pronunciation, fluency, accuracy and grammar — analyzed in seconds." },
            { icon: Globe, title: "Real-world roleplay", desc: "Practice restaurants, interviews, airports, immigration. AI plays the other side." },
            { icon: BookOpen, title: "Spaced-repetition vocab", desc: "Words you'll actually remember, scheduled to your forgetting curve." },
            { icon: Brain, title: "AI-generated lessons", desc: "New grammar, reading and quizzes tailored to your goal — every day." },
            { icon: Trophy, title: "CEFR assessments", desc: "Know exactly where you are: A1 to C2, with a clear path to the next level." },
          ].map((f) => (
            <Card key={f.title} className="p-6 hover:shadow-glow transition-shadow">
              <div className="size-11 rounded-xl bg-primary-soft grid place-items-center text-primary mb-4"><f.icon className="size-5" /></div>
              <h3 className="font-semibold mb-1">{f.title}</h3>
              <p className="text-sm text-muted-foreground">{f.desc}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="container max-w-6xl mx-auto px-4 pb-24">
        <Card className="overflow-hidden border-0 shadow-glow">
          <div className="bg-hero-gradient text-primary-foreground p-12 md:p-16 text-center">
            <h2 className="text-3xl md:text-4xl font-bold mb-3">Your fluency journey starts in 60 seconds.</h2>
            <p className="opacity-90 max-w-xl mx-auto mb-6">Tell us your native language, target language, and goal. Mentor builds the rest.</p>
            <Link to="/auth"><Button size="lg" variant="secondary" className="h-12 px-8">Get started — it's free</Button></Link>
          </div>
        </Card>
      </section>

      <footer className="border-t border-border/60 py-8 text-center text-sm text-muted-foreground">
        © 2026 LanguageMentor AI
      </footer>
    </div>
  );
}
