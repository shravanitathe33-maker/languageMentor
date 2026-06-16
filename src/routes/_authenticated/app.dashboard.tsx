import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { getDashboard } from "@/lib/learn.functions";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { MessageSquare, Mic, Theater, BookOpen, Library, GraduationCap, Flame, Trophy, Target } from "lucide-react";

export const Route = createFileRoute("/_authenticated/app/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — LanguageMentor AI" }] }),
  component: Dashboard,
});

const SKILLS = [
  { key: "speaking", label: "Speaking" },
  { key: "listening", label: "Listening" },
  { key: "reading", label: "Reading" },
  { key: "writing", label: "Writing" },
  { key: "grammar", label: "Grammar" },
  { key: "vocabulary", label: "Vocabulary" },
];

function Dashboard() {
  const fetchDash = useServerFn(getDashboard);
  const { data, isLoading } = useQuery({ queryKey: ["dashboard"], queryFn: () => fetchDash() });

  if (isLoading || !data) return <div className="p-8">Loading…</div>;
  const { profile, moduleAverages, vocabCounts, vocabDue } = data;
  const totalVocab = vocabCounts.new + vocabCounts.learning + vocabCounts.familiar + vocabCounts.mastered;

  return (
    <div className="p-6 md:p-10 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Good to see you{profile?.display_name ? `, ${profile.display_name}` : ""}.</h1>
        <p className="text-muted-foreground">Learning {profile?.target_language} • explained in {profile?.native_language}</p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Flame} label="Streak" value={`${profile?.streak_days ?? 0} days`} accent />
        <StatCard icon={Trophy} label="XP" value={profile?.xp ?? 0} />
        <StatCard icon={Library} label="Vocabulary" value={`${vocabCounts.mastered}/${totalVocab}`} hint="mastered" />
        <StatCard icon={Target} label="Due to review" value={vocabDue} hint="words" />
      </div>

      <Card className="p-6 bg-hero-gradient text-primary-foreground shadow-glow border-0">
        <div className="flex flex-col md:flex-row md:items-center gap-4 justify-between">
          <div>
            <div className="text-sm opacity-80">Today's recommendation</div>
            <h2 className="text-xl font-semibold mt-1">Practice a {profile?.goal ?? "daily"} conversation with Mentor</h2>
            <p className="text-sm opacity-90 mt-1">5 minutes of focused chat goes further than 30 minutes of review.</p>
          </div>
          <Link to="/app/tutor"><Button variant="secondary" size="lg">Start chatting</Button></Link>
        </div>
      </Card>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h3 className="font-semibold mb-4">Skill scores</h3>
          <div className="space-y-3">
            {SKILLS.map((s) => {
              const score = moduleAverages[s.key] ?? 0;
              return (
                <div key={s.key}>
                  <div className="flex justify-between text-sm mb-1"><span>{s.label}</span><span className="text-muted-foreground">{score}</span></div>
                  <Progress value={score} className="h-2" />
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="font-semibold mb-4">Quick practice</h3>
          <div className="grid grid-cols-2 gap-3">
            {[
              { to: "/app/tutor", icon: MessageSquare, label: "Ask Mentor" },
              { to: "/app/speaking", icon: Mic, label: "Speak" },
              { to: "/app/scenarios", icon: Theater, label: "Roleplay" },
              { to: "/app/lessons", icon: BookOpen, label: "Lesson" },
              { to: "/app/vocabulary", icon: Library, label: "Vocab review" },
              { to: "/app/assessment", icon: GraduationCap, label: "Test level" },
            ].map((q) => (
              <Link key={q.to} to={q.to} className="p-4 rounded-xl border hover:border-primary/40 hover:bg-primary-soft/50 transition flex flex-col items-start gap-2">
                <q.icon className="size-5 text-primary" />
                <span className="font-medium text-sm">{q.label}</span>
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, hint, accent }: { icon: React.ComponentType<{ className?: string }>; label: string; value: React.ReactNode; hint?: string; accent?: boolean }) {
  return (
    <Card className={`p-5 ${accent ? "bg-coral-gradient text-coral-foreground border-0" : ""}`}>
      <div className="flex items-center gap-2 text-xs uppercase tracking-wider opacity-80"><Icon className="size-4" />{label}</div>
      <div className="mt-2 text-2xl font-bold">{value}</div>
      {hint && <div className="text-xs opacity-70 mt-0.5">{hint}</div>}
    </Card>
  );
}
