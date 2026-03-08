import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { GeminiChatRequestSchema } from "../types";

const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY || "";

export const geminiRouter = new Hono();

// Gemini chat
geminiRouter.post("/chat", zValidator("json", GeminiChatRequestSchema), async (c) => {
  const { messages, model, systemPrompt } = c.req.valid("json");

  const systemInstruction =
    systemPrompt ||
    "You are Akin AI powered by Google Gemini. You are helpful, intelligent, and knowledgeable.";

  // Convert messages to Gemini format
  const contents = messages.map((msg) => ({
    role: msg.role === "assistant" ? "model" : "user",
    parts: [{ text: msg.content }],
  }));

  const body = {
    system_instruction: { parts: [{ text: systemInstruction }] },
    contents,
    generationConfig: {
      temperature: 0.7,
      topK: 40,
      topP: 0.95,
      maxOutputTokens: 8192,
    },
  };

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GOOGLE_API_KEY}`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": GOOGLE_API_KEY,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const err = (await response.json().catch(() => ({ error: { message: "Unknown error" } }))) as {
      error?: { message?: string };
    };
    return c.json({ error: { message: err?.error?.message || "Gemini API error" } }, 500);
  }

  const data = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const content = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
  return c.json({ data: { content, model } });
});

// Gemini models
geminiRouter.get("/models", (c) => {
  return c.json({
    data: [
      { id: "gemini-2.0-flash", name: "Gemini 2.0 Flash", description: "Latest fast model" },
      { id: "gemini-1.5-pro", name: "Gemini 1.5 Pro", description: "Powerful long-context model" },
      { id: "gemini-1.5-flash", name: "Gemini 1.5 Flash", description: "Fast efficient model" },
    ],
  });
});
