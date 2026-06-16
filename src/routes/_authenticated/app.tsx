import { createFileRoute, Link, Outlet, useRouterState, useNavigate, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { getProfile } from "@/lib/learn.functions";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Sparkles, LayoutDashboard, MessageSquare, BookOpen, Library, Mic, Theater, GraduationCap, LogOut, Flame, PenTool } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/app")({
  component: AppLayout,
});

const NAV = [
  { to: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/app/tutor", label: "AI Tutor", icon: MessageSquare },
  { to: "/app/lessons", label: "Lessons", icon: BookOpen },
  { to: "/app/alphabet", label: "Alphabet", icon: PenTool },
  { to: "/app/tracing", label: "Tracing", icon: PenTool },
  { to: "/app/vocabulary", label: "Vocabulary", icon: Library },
  { to: "/app/speaking", label: "Speaking", icon: Mic },
  { to: "/app/scenarios", label: "Scenarios", icon: Theater },
  { to: "/app/assessment", label: "Assessment", icon: GraduationCap },
] as const;

function AppLayout() {
  const navigate = useNavigate();
  const fetchProfile = useServerFn(getProfile);
  const { data: profile, isLoading } = useQuery({ queryKey: ["profile"], queryFn: () => fetchProfile() });
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  if (!isLoading && profile && !profile.onboarded) {
    throw redirect({ to: "/onboarding" });
  }

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  }

  return (
    <div className="min-h-screen flex bg-background">
      <aside className="w-64 border-r border-sidebar-border bg-sidebar text-sidebar-foreground flex-shrink-0 hidden md:flex flex-col">
        <Link to="/app/dashboard" className="flex items-center gap-2 px-5 h-16 border-b border-sidebar-border">
          <div className="size-8 rounded-lg bg-hero-gradient grid place-items-center text-primary-foreground"><Sparkles className="size-4" /></div>
          <span className="font-display font-bold">Mentor</span>
        </Link>
        <nav className="p-3 flex-1 space-y-1">
          {NAV.map((n) => {
            const active = pathname.startsWith(n.to);
            return (
              <Link key={n.to} to={n.to} className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition ${active ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium" : "hover:bg-sidebar-accent/60"}`}>
                <n.icon className="size-4" /> {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="p-3 border-t border-sidebar-border">
          {profile && (
            <div className="px-3 py-2 rounded-lg bg-coral-gradient text-coral-foreground mb-2 flex items-center gap-2">
              <Flame className="size-4" />
              <div className="text-sm"><div className="font-bold leading-tight">{profile.streak_days}-day streak</div><div className="text-xs opacity-90">{profile.xp} XP</div></div>
            </div>
          )}
          <div className="text-xs text-muted-foreground px-3 truncate mb-1">{profile?.display_name ?? "Learner"}</div>
          <Button variant="ghost" size="sm" className="w-full justify-start" onClick={signOut}><LogOut className="size-4 mr-2" />Sign out</Button>
        </div>
      </aside>
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t bg-sidebar text-sidebar-foreground">
        <div className="flex justify-around p-1 overflow-x-auto">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} className="flex flex-col items-center gap-0.5 px-2 py-1.5 rounded text-[10px]">
              <n.icon className="size-4" />{n.label}
            </Link>
          ))}
        </div>
      </div>
      <main className="flex-1 min-w-0 pb-20 md:pb-0">
        <Outlet />
      </main>
    </div>
  );
}
