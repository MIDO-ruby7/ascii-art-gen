import type { AIConfig } from "./types";
import { AnthropicProvider } from "./anthropic";
import { OpenAIProvider } from "./openai";

export interface ImageInput {
  base64: string;
  mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif";
}

export interface AIProvider {
  generate(systemPrompt: string, userPrompt: string, image?: ImageInput): Promise<string>;
}

export function getProvider(config: AIConfig, env: CloudflareEnv): AIProvider {
  if (config.provider === "anthropic") {
    return new AnthropicProvider(config.model, env.ANTHROPIC_API_KEY);
  }
  return new OpenAIProvider(config.model, env.OPENAI_API_KEY);
}

export interface CloudflareEnv {
  DB: D1Database;
  ANTHROPIC_API_KEY: string;
  OPENAI_API_KEY: string;
  ADMIN_PASSWORD: string;
  GOOGLE_CLIENT_ID: string;
  JWT_SECRET: string;
}
