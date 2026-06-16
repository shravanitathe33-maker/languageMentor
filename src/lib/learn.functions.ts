import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const getProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("profiles")
      .select("*")
      .eq("id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  });

const OnboardingSchema = z.object({
  native_language: z.string().min(1).max(64),
  target_language: z.string().min(1).max(64),
  level: z.enum(["complete_beginner", "beginner", "intermediate", "advanced"]),
  goal: z.string().min(1).max(32),
  time_commitment_min: z.number().int().min(5).max(240),
  display_name: z.string().max(80).optional(),
});

export const completeOnboarding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => OnboardingSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("profiles")
      .update({ ...data, onboarded: true })
      .eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [profile, progress, vocabStats, dueVocab] = await Promise.all([
      context.supabase.from("profiles").select("*").eq("id", context.userId).maybeSingle(),
      context.supabase
        .from("lesson_progress")
        .select("module,score,created_at")
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(50),
      context.supabase.from("vocabulary").select("state").eq("user_id", context.userId),
      context.supabase
        .from("vocabulary")
        .select("id", { count: "exact", head: true })
        .eq("user_id", context.userId)
        .lte("due_at", new Date().toISOString()),
    ]);

    const moduleAverages: Record<string, number> = {};
    const moduleBuckets: Record<string, number[]> = {};
    for (const row of progress.data ?? []) {
      (moduleBuckets[row.module] ??= []).push(row.score);
    }
    for (const [k, arr] of Object.entries(moduleBuckets)) {
      moduleAverages[k] = Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);
    }

    const vocabCounts = { new: 0, learning: 0, familiar: 0, mastered: 0 };
    for (const v of vocabStats.data ?? []) {
      vocabCounts[v.state as keyof typeof vocabCounts]++;
    }

    return {
      profile: profile.data,
      moduleAverages,
      vocabCounts,
      vocabDue: dueVocab.count ?? 0,
      recentProgress: progress.data ?? [],
    };
  });

const ScoreSchema = z.object({
  module: z.string().min(1).max(32),
  score: z.number().int().min(0).max(100),
  meta: z.record(z.string(), z.any()).optional(),
});

export const recordProgress = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ScoreSchema.parse(d))
  .handler(async ({ data, context }) => {
    const today = new Date().toISOString().slice(0, 10);
    const { data: prof } = await context.supabase
      .from("profiles").select("last_active_date, streak_days, xp")
      .eq("id", context.userId).maybeSingle();

    let streak = prof?.streak_days ?? 0;
    if (prof?.last_active_date !== today) {
      const y = new Date(); y.setDate(y.getDate() - 1);
      const yest = y.toISOString().slice(0, 10);
      streak = prof?.last_active_date === yest ? streak + 1 : 1;
    }

    await context.supabase.from("lesson_progress").insert({
      user_id: context.userId, module: data.module, score: data.score, meta: (data.meta ?? null) as any,
    });
    await context.supabase.from("profiles").update({
      last_active_date: today,
      streak_days: streak,
      xp: (prof?.xp ?? 0) + Math.round(data.score / 2),
    }).eq("id", context.userId);

    return { ok: true, streak };
  });

export const listDueVocab = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("vocabulary").select("*")
      .eq("user_id", context.userId)
      .order("due_at", { ascending: true })
      .limit(20);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

const ReviewSchema = z.object({
  id: z.string().uuid(),
  quality: z.number().int().min(0).max(5), // 0 again, 3 good, 5 easy
});

export const reviewVocab = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ReviewSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase
      .from("vocabulary").select("*").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    if (!row) throw new Error("Not found");

    // SM-2 lite
    let ease = row.ease;
    let interval = row.interval_days;
    let reps = row.reps;
    if (data.quality < 3) {
      reps = 0; interval = 1;
    } else {
      reps += 1;
      interval = reps === 1 ? 1 : reps === 2 ? 3 : Math.round(interval * ease);
      ease = Math.max(1.3, ease + (0.1 - (5 - data.quality) * (0.08 + (5 - data.quality) * 0.02)));
    }
    const state =
      reps === 0 ? "learning" :
      reps < 3 ? "learning" :
      interval < 14 ? "familiar" : "mastered";

    const due = new Date(); due.setDate(due.getDate() + interval);
    await context.supabase.from("vocabulary").update({
      ease, interval_days: interval, reps, state, due_at: due.toISOString(),
    }).eq("id", data.id);
    return { ok: true };
  });

const AddVocabSchema = z.object({
  words: z.array(z.object({
    word: z.string().min(1).max(120),
    translation: z.string().min(1).max(240),
    example: z.string().max(500).optional(),
    pronunciation: z.string().max(120).optional(),
  })).min(1).max(50),
});

export const addVocabBatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => AddVocabSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { data: prof } = await context.supabase
      .from("profiles").select("target_language").eq("id", context.userId).maybeSingle();
    const target = prof?.target_language ?? "English";
    const rows = data.words.map((w) => ({
      user_id: context.userId, target_language: target,
      word: w.word, translation: w.translation, example: w.example ?? null,
      pronunciation: w.pronunciation ?? null,
    }));
    const { error } = await context.supabase.from("vocabulary").insert(rows);
    if (error) throw new Error(error.message);
    return { ok: true, count: rows.length };
  });
