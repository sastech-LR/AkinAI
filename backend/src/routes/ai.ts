import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { ChatRequestSchema, ImageGenRequestSchema, TTSRequestSchema } from "../types";

const OPENAI_BASE_URL = process.env.OPENAI_BASE_URL || "https://api.openai.com/v1";
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || "";

export const aiRouter = new Hono();

// Available models endpoint
aiRouter.get("/models", (c) => {
  const models = [
    {
      id: "gpt-4o",
      name: "GPT-4o",
      provider: "OpenAI",
      description: "Most capable GPT-4 model with vision and reasoning",
      capabilities: ["text", "vision", "reasoning", "code"],
    },
    {
      id: "gpt-4o-mini",
      name: "GPT-4o Mini",
      provider: "OpenAI",
      description: "Fast and efficient GPT-4o variant",
      capabilities: ["text", "vision", "code"],
    },
    {
      id: "o1-mini",
      name: "o1 Mini",
      provider: "OpenAI",
      description: "Advanced reasoning model",
      capabilities: ["text", "reasoning", "math", "code"],
    },
    {
      id: "gemini-2.0-flash",
      name: "Gemini 2.0 Flash",
      provider: "Google",
      description: "Google's latest fast multimodal model",
      capabilities: ["text", "vision", "reasoning", "code"],
    },
    {
      id: "gemini-1.5-pro",
      name: "Gemini 1.5 Pro",
      provider: "Google",
      description: "Google's powerful long-context model",
      capabilities: ["text", "vision", "long-context", "code"],
    },
  ];
  return c.json({ data: models });
});

// Chat completion - streaming SSE
aiRouter.post("/chat", zValidator("json", ChatRequestSchema), async (c) => {
  const { messages, model, stream, webSearch, systemPrompt } = c.req.valid("json");

  const systemMessages: { role: string; content: string }[] = systemPrompt
    ? [{ role: "system", content: systemPrompt }]
    : [
        {
          role: "system",
          content:
            "You are Akin AI, the world's most advanced AI assistant. You are helpful, intelligent, creative, and knowledgeable. You can help with coding, writing, analysis, math, research, and much more. You have access to the latest information and can search the web when needed.",
        },
      ];

  const allMessages = [...systemMessages, ...messages];

  const body: Record<string, unknown> = {
    model,
    messages: allMessages,
    stream,
  };

  if (webSearch) {
    body.tools = [{ type: "web_search_preview" }];
  }

  const response = await fetch(`${OPENAI_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: { message: "Unknown error" } })) as { error?: { message?: string } };
    return c.json({ error: { message: err?.error?.message || "AI API error" } }, 500);
  }

  if (stream) {
    c.header("Content-Type", "text/event-stream");
    c.header("Cache-Control", "no-cache");
    c.header("Connection", "keep-alive");
    return c.body(response.body!);
  }

  const data = await response.json() as { choices?: { message?: { content?: string } }[]; usage?: unknown };
  const content = data.choices?.[0]?.message?.content || "";
  return c.json({ data: { content, model, usage: data.usage } });
});

// Image generation
aiRouter.post("/image/generate", zValidator("json", ImageGenRequestSchema), async (c) => {
  const { prompt, size, quality, n, model } = c.req.valid("json");

  const response = await fetch(`${OPENAI_BASE_URL}/images/generations`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({ model, prompt, n, size, quality, response_format: "url" }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: { message: "Unknown error" } })) as { error?: { message?: string } };
    return c.json({ error: { message: err?.error?.message || "Image generation failed" } }, 500);
  }

  const data = await response.json() as { data?: { url?: string; b64_json?: string }[] };
  const images = data.data?.map((item) => item.url || item.b64_json) || [];
  return c.json({ data: { images } });
});

// Text to speech
aiRouter.post("/tts", zValidator("json", TTSRequestSchema), async (c) => {
  const { text, voice, model } = c.req.valid("json");

  const response = await fetch(`${OPENAI_BASE_URL}/audio/speech`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({ model, input: text, voice }),
  });

  if (!response.ok) {
    return c.json({ error: { message: "TTS failed" } }, 500);
  }

  c.header("Content-Type", "audio/mpeg");
  return c.body(response.body!);
});

// Speech to text (transcription)
aiRouter.post("/transcribe", async (c) => {
  const formData = await c.req.formData();
  const audioFile = formData.get("file");

  if (!audioFile || !(audioFile instanceof File)) {
    return c.json({ error: { message: "No audio file provided" } }, 400);
  }

  const fd = new FormData();
  fd.append("file", audioFile);
  fd.append("model", "whisper-1");

  const response = await fetch(`${OPENAI_BASE_URL}/audio/transcriptions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${OPENAI_API_KEY}` },
    body: fd,
  });

  if (!response.ok) {
    return c.json({ error: { message: "Transcription failed" } }, 500);
  }

  const data = await response.json() as { text?: string };
  return c.json({ data: { text: data.text } });
});

// Vision/image analysis
aiRouter.post("/vision", async (c) => {
  const body = await c.req.json() as { image?: string; prompt?: string; model?: string };
  const { image, prompt, model = "gpt-4o" } = body;

  const response = await fetch(`${OPENAI_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "system",
          content: "You are Akin AI, an expert visual analyst. Describe and analyze images in detail.",
        },
        {
          role: "user",
          content: [
            { type: "text", text: prompt || "Analyze this image in detail." },
            { type: "image_url", image_url: { url: image } },
          ],
        },
      ],
      max_tokens: 1024,
    }),
  });

  if (!response.ok) {
    return c.json({ error: { message: "Vision analysis failed" } }, 500);
  }

  const data = await response.json() as { choices?: { message?: { content?: string } }[] };
  return c.json({ data: { content: data.choices?.[0]?.message?.content || "" } });
});
