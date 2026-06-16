import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { generateText } from "ai";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";

function gateway() {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) throw new Error("Missing LOVABLE_API_KEY");
  return createLovableAiGatewayProvider(key);
}

function tryParseJson(text: string): unknown {
  try { return JSON.parse(text); } catch { return null; }
}

function extractJson(text: string): unknown {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const direct = tryParseJson(cleaned);
  if (direct !== null) return direct;
  // try object
  const s = cleaned.indexOf("{");
  const e = cleaned.lastIndexOf("}");
  if (s !== -1 && e > s) {
    const v = tryParseJson(cleaned.slice(s, e + 1));
    if (v !== null) return v;
  }
  // try array
  const as = cleaned.indexOf("[");
  const ae = cleaned.lastIndexOf("]");
  if (as !== -1 && ae > as) {
    const v = tryParseJson(cleaned.slice(as, ae + 1));
    if (v !== null) return v;
  }
  return null;
}

async function generateJson<T>(opts: {
  prompt: string;
  schema: z.ZodType<T>;
  fallback: T;
  temperature?: number;
}): Promise<T> {
  const model = gateway()("google/gemini-3-flash-preview");
  const sys = "You are a strict JSON generator. Return ONLY valid JSON. No markdown, no code fences, no commentary.";
  try {
    const first = await generateText({
      model,
      temperature: opts.temperature ?? 0.3,
      system: sys,
      prompt: opts.prompt,
    });
    const parsed = extractJson(first.text);
    if (parsed !== null) {
      const v = opts.schema.safeParse(parsed);
      if (v.success) return v.data;
    }
    // repair attempt
    const repair = await generateText({
      model,
      temperature: 0,
      system: sys,
      prompt: `Fix the following so it is valid JSON only, matching the original request. Return JSON only.\n\nOriginal request:\n${opts.prompt}\n\nDraft:\n${first.text}`,
    });
    const parsed2 = extractJson(repair.text);
    if (parsed2 !== null) {
      const v = opts.schema.safeParse(parsed2);
      if (v.success) return v.data;
    }
  } catch (e) {
    console.error("generateJson error", e);
  }
  return opts.fallback;
}

async function getProf(context: { supabase: any; userId: string }) {
  const { data } = await context.supabase
    .from("profiles").select("native_language,target_language,level,goal").eq("id", context.userId).maybeSingle();
  return {
    native: data?.native_language ?? "English",
    target: data?.target_language ?? "Spanish",
    level: data?.level ?? "beginner",
    goal: data?.goal ?? "daily communication",
  };
}

// ============ VOCAB ============
const VocabReqSchema = z.object({ topic: z.string().min(1).max(120), count: z.number().int().min(3).max(15).default(8) });
const VocabOut = z.object({
  words: z.array(z.object({
    word: z.string(),
    translation: z.string(),
    example: z.string().optional().default(""),
    pronunciation: z.string().optional().default(""),
  })).min(1),
});

export const aiGenerateVocab = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => VocabReqSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { native, target, level } = await getProf(context);
    return generateJson({
      schema: VocabOut,
      fallback: { words: [{ word: data.topic, translation: data.topic, example: "", pronunciation: "" }] },
      prompt: `Generate ${data.count} ${target} vocabulary words for topic "${data.topic}" at ${level} level.
Return JSON: {"words":[{"word":"<${target}>","translation":"<${native} meaning>","example":"<short ${target} sentence>","pronunciation":"<simple phonetic hint>"}]}`,
    });
  });

// ============ LESSON ============
const LessonReqSchema = z.object({ topic: z.string().min(1).max(120).optional() });
const LessonOut = z.object({
  title: z.string(),
  intro: z.string(),
  vocabulary: z.array(z.object({ word: z.string(), translation: z.string() })),
  grammar: z.object({ topic: z.string(), explanation: z.string(), examples: z.array(z.string()) }),
  reading: z.string(),
  quiz: z.array(z.object({
    question: z.string(),
    choices: z.array(z.string()),
    answerIndex: z.coerce.number().int(),
  })),
});

export const aiGenerateLesson = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => LessonReqSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { native, target, level, goal } = await getProf(context);
    const topic = data.topic ?? "everyday communication";
    return generateJson({
      schema: LessonOut,
      fallback: {
        title: `${topic} in ${target}`,
        intro: `A practical ${target} lesson for ${native} speakers.`,
        vocabulary: [{ word: topic, translation: `Meaning in ${native}` }],
        grammar: { topic: `${target} basics`, explanation: `Common ${target} patterns.`, examples: [`Example in ${target}.`] },
        reading: `Short ${target} passage about ${topic}.`,
        quiz: [{ question: "What is this lesson about?", choices: [topic, "Other", "Nothing", "Math"], answerIndex: 0 }],
      },
      prompt: `Create a ${target} lesson for a ${level} learner (goal: ${goal}). Topic: ${topic}. Explain in ${native}.
Return JSON shape:
{"title":"","intro":"","vocabulary":[{"word":"","translation":""}],"grammar":{"topic":"","explanation":"","examples":["","",""]},"reading":"","quiz":[{"question":"","choices":["a","b","c","d"],"answerIndex":0}]}
Include 4-8 vocabulary items, 2-4 grammar examples, 3-5 quiz questions each with exactly 4 choices and answerIndex 0-3.`,
    });
  });

// ============ SPEAKING ============
const SpeakingSchema = z.object({
  prompt: z.string().min(1).max(400),
  transcript: z.string().min(1).max(2000),
});
const SpeakingOut = z.object({
  pronunciation: z.number(),
  fluency: z.number(),
  accuracy: z.number(),
  grammar: z.number(),
  overall: z.number(),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
  corrected: z.string(),
  feedback: z.string(),
});

export const aiScoreSpeaking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => SpeakingSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { native, target, level } = await getProf(context);
    return generateJson({
      schema: SpeakingOut,
      fallback: {
        pronunciation: 50, fluency: 50, accuracy: 50, grammar: 50, overall: 50,
        strengths: ["You attempted the prompt."],
        improvements: ["Try again with clearer audio."],
        corrected: data.transcript,
        feedback: "Could not analyze automatically. Please try again.",
      },
      prompt: `You are a ${target} coach for a ${native} speaker at ${level}.
Prompt: "${data.prompt}"
Learner said: "${data.transcript}"
Return JSON: {"pronunciation":0-100,"fluency":0-100,"accuracy":0-100,"grammar":0-100,"overall":0-100,"strengths":["..."],"improvements":["..."],"corrected":"<corrected ${target}>","feedback":"<short coaching in ${native}>"}`,
    });
  });

// Speaking practice items: words + phrases with pronunciation
const SpeakingPracticeOut = z.object({
  items: z.array(z.object({
    text: z.string(),
    translation: z.string(),
    pronunciation: z.string(),
    tip: z.string().optional().default(""),
  })).min(1),
});

export const aiSpeakingPractice = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { native, target, level } = await getProf(context);
    return generateJson({
      schema: SpeakingPracticeOut,
      fallback: { items: [{ text: "Hello", translation: "Hello", pronunciation: "heh-loh", tip: "" }] },
      prompt: `Give 10 useful ${target} items (mix of single words and short phrases) for pronunciation practice at ${level} level.
Return JSON: {"items":[{"text":"<${target}>","translation":"<${native}>","pronunciation":"<IPA or simple phonetic spelling>","tip":"<1 sentence pronunciation tip in ${native}>"}]}`,
    });
  });

// ============ ASSESSMENT ============
const AssessmentSchema = z.object({
  answers: z.array(z.object({ q: z.string(), a: z.string() })).min(3).max(20),
});
const AssessmentOut = z.object({
  cefr_level: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]),
  overall_score: z.number(),
  scores: z.object({
    grammar: z.number(),
    vocabulary: z.number(),
    reading: z.number(),
    writing: z.number(),
  }),
  summary: z.string(),
  next_steps: z.array(z.string()),
});

export const aiRunAssessment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => AssessmentSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { native, target } = await getProf(context);
    const result = await generateJson({
      schema: AssessmentOut,
      fallback: {
        cefr_level: "A1" as const,
        overall_score: 40,
        scores: { grammar: 40, vocabulary: 40, reading: 40, writing: 40 },
        summary: "Assessment could not be fully evaluated. Try again.",
        next_steps: ["Practice basic vocabulary", "Review simple grammar", "Try short readings"],
      },
      prompt: `Evaluate this ${target} placement assessment for a ${native} speaker.
Answers:
${data.answers.map((x, i) => `${i + 1}. Q: ${x.q}\n   A: ${x.a}`).join("\n")}

Return JSON: {"cefr_level":"A1|A2|B1|B2|C1|C2","overall_score":0-100,"scores":{"grammar":0-100,"vocabulary":0-100,"reading":0-100,"writing":0-100},"summary":"<3-4 sentences in ${native}>","next_steps":["3-6 recommendations"]}`,
    });

    const { error } = await context.supabase.from("assessments").insert({
      user_id: context.userId,
      target_language: target,
      cefr_level: result.cefr_level,
      overall_score: Math.round(result.overall_score),
      scores: result.scores as any,
      summary: result.summary,
    });
    if (error) console.error(error);
    return result;
  });

const AssessmentQsOut = z.object({
  questions: z.array(z.object({
    prompt: z.string(),
    kind: z.enum(["multiple_choice", "fill_blank", "translate", "open"]),
    choices: z.array(z.string()).optional(),
  })).min(1),
});

export const aiAssessmentQuestions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { native, target, level } = await getProf(context);
    return generateJson({
      schema: AssessmentQsOut,
      fallback: {
        questions: [
          { prompt: `Translate to ${target}: "Hello, how are you?"`, kind: "translate" as const },
          { prompt: `Translate to ${target}: "I would like a coffee, please."`, kind: "translate" as const },
          { prompt: `Write 2-3 sentences in ${target} about your day.`, kind: "open" as const },
        ],
      },
      prompt: `Create 8 progressively harder ${target} placement questions (mix multiple_choice, fill_blank, translate, and one open writing prompt) for a ${level} learner. Prompts in ${native}, answers expected in ${target}.
Return JSON: {"questions":[{"prompt":"","kind":"multiple_choice|fill_blank|translate|open","choices":["only for multiple_choice"]}]}`,
    });
  });

// ============ ALPHABET / WRITING ============
const AlphabetOut = z.object({
  script_name: z.string(),
  notes: z.string(),
  letters: z.array(z.object({
    letter: z.string(),
    name: z.string(),
    sound: z.string(),
    example_word: z.string(),
    example_translation: z.string(),
    stroke_guide: z.string(),
  })).min(1),
});

export const aiAlphabet = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { native, target } = await getProf(context);
    return generateJson({
      schema: AlphabetOut,
      temperature: 0.2,
      fallback: {
        script_name: `${target} alphabet`,
        notes: `Basic ${target} writing system.`,
        letters: [{ letter: "A", name: "A", sound: "ah", example_word: "Apple", example_translation: "Apple", stroke_guide: "Draw two diagonal lines meeting at the top, then a horizontal bar." }],
      },
      prompt: `List every letter/character of the ${target} writing system (if ${target} uses thousands of characters like Chinese, return the 40 most essential beginner characters instead, and mention this in notes).
For each, give:
- letter: the character as written
- name: how the letter is named in ${target}
- sound: pronunciation in simple phonetics (and IPA if helpful)
- example_word: a common ${target} word starting with or containing it
- example_translation: the ${native} meaning of that word
- stroke_guide: a clear step-by-step description in ${native} of how to write the character (stroke order, direction, shape)

Return JSON: {"script_name":"","notes":"<short ${native} intro>","letters":[{"letter":"","name":"","sound":"","example_word":"","example_translation":"","stroke_guide":""}]}`,
    });
  });

// ============ TRACING FEEDBACK ============
const TracingOut = z.object({
  score: z.number(),
  verdict: z.string(),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
  next_tip: z.string(),
});

export const aiTracingFeedback = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    letter: z.string().min(1),
    stroke_guide: z.string().default(""),
    image_data_url: z.string().startsWith("data:image/"),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { native, target } = await getProf(context);
    const model = gateway()("google/gemini-3-flash-preview");
    const sys = "You are a strict JSON generator. Return ONLY valid JSON. No markdown, no code fences.";
    const instr = `You are a ${target} handwriting coach. The learner attempted to write the character "${data.letter}".
Reference stroke guide: ${data.stroke_guide || "(not provided)"}.
Look at the attached image of their drawing on a square canvas (a faint gray guide of the target character is shown behind their black ink). Judge shape accuracy, stroke order plausibility, proportions, and legibility — ignore the faint gray guide.
Reply in ${native} with this exact JSON shape:
{"score": <0-100 integer>, "verdict": "<one sentence>", "strengths": ["..."], "improvements": ["..."], "next_tip": "<one concrete next step>"}`;
    const fallback = { score: 60, verdict: "Nice attempt — keep practicing!", strengths: ["You completed the character."], improvements: ["Work on consistent stroke thickness."], next_tip: "Trace slowly over the guide a few times before writing freehand." };
    try {
      const res = await generateText({
        model,
        temperature: 0.2,
        system: sys,
        messages: [{
          role: "user",
          content: [
            { type: "text", text: instr },
            { type: "image", image: data.image_data_url },
          ],
        }],
      });
      const parsed = extractJson(res.text);
      if (parsed !== null) {
        const v = TracingOut.safeParse(parsed);
        if (v.success) return v.data;
      }
    } catch (e) {
      console.error("aiTracingFeedback error", e);
    }
    return fallback;
  });
