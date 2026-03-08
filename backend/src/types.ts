import { z } from "zod";

// Chat message schema
export const MessageSchema = z.object({
  role: z.enum(["user", "assistant", "system"]),
  content: z.string(),
});

// Chat request schema
export const ChatRequestSchema = z.object({
  messages: z.array(MessageSchema),
  model: z.string().default("gpt-4o"),
  stream: z.boolean().optional().default(false),
  webSearch: z.boolean().optional().default(false),
  systemPrompt: z.string().optional(),
});

// Image generation request
export const ImageGenRequestSchema = z.object({
  prompt: z.string(),
  size: z.enum(["1024x1024", "1792x1024", "1024x1792"]).default("1024x1024"),
  quality: z.enum(["standard", "hd"]).default("standard"),
  n: z.number().min(1).max(4).default(1),
  model: z.string().default("gpt-image-1"),
});

// TTS request
export const TTSRequestSchema = z.object({
  text: z.string(),
  voice: z.enum(["alloy", "echo", "fable", "onyx", "nova", "shimmer"]).default("alloy"),
  model: z.string().default("gpt-4o-mini-tts"),
});

// Transcription - handled via FormData in route

// Gemini chat request
export const GeminiChatRequestSchema = z.object({
  messages: z.array(MessageSchema),
  model: z.string().default("gemini-2.0-flash"),
  systemPrompt: z.string().optional(),
});

// Models list response
export const ModelInfoSchema = z.object({
  id: z.string(),
  name: z.string(),
  provider: z.string(),
  description: z.string(),
  capabilities: z.array(z.string()),
});

export type Message = z.infer<typeof MessageSchema>;
export type ChatRequest = z.infer<typeof ChatRequestSchema>;
export type ImageGenRequest = z.infer<typeof ImageGenRequestSchema>;
export type TTSRequest = z.infer<typeof TTSRequestSchema>;
export type GeminiChatRequest = z.infer<typeof GeminiChatRequestSchema>;
export type ModelInfo = z.infer<typeof ModelInfoSchema>;
