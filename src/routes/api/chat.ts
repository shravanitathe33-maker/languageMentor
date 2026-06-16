import { createFileRoute } from "@tanstack/react-router";
import { convertToModelMessages, streamText, type UIMessage } from "ai";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = (await request.json()) as {
          messages?: UIMessage[];
          mode?: "tutor" | "scenario";
          scenarioKey?: string;
          nativeLanguage?: string;
          targetLanguage?: string;
          level?: string;
        };
        if (!Array.isArray(body.messages)) return new Response("messages required", { status: 400 });

        const key = process.env.LOVABLE_API_KEY;
        if (!key) return new Response("Missing LOVABLE_API_KEY", { status: 500 });

        const native = body.nativeLanguage ?? "English";
        const target = body.targetLanguage ?? "Spanish";
        const level = body.level ?? "beginner";

        const system =
          body.mode === "scenario"
            ? `You are roleplaying a realistic "${body.scenarioKey ?? "restaurant"}" scenario in ${target} with a ${level}-level learner whose native language is ${native}.
Stay fully in character. Speak primarily in ${target}, but if the learner is clearly stuck, offer a brief ${native} hint in parentheses.
Keep replies 1-3 sentences. After each learner message, naturally guide the conversation forward. Do not break character with meta commentary.`
            : `You are "Mentor", a warm, expert ${target} tutor for a ${level}-level student whose native language is ${native}.
Teaching rules:
- Explain grammar, vocabulary, and culture in ${native} (the student's native language) so they always understand.
- Provide all ${target} examples clearly, then translate them into ${native}.
- When the student makes a mistake, gently correct it and explain why in ${native}.
- Keep answers focused (under 180 words unless they ask for a deep dive).
- Use bullet lists and short examples. Use simple formatting and emojis sparingly.
- Encourage them and suggest a quick follow-up exercise at the end of each reply.`;

        const gateway = createLovableAiGatewayProvider(key);
        const result = streamText({
          model: gateway("google/gemini-3-flash-preview"),
          system,
          messages: await convertToModelMessages(body.messages),
        });

        return result.toUIMessageStreamResponse({ originalMessages: body.messages });
      },
    },
  },
});
