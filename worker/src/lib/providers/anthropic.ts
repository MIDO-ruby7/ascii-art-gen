import Anthropic from "@anthropic-ai/sdk";
import type { AIProvider, ImageInput } from "./index";

export class AnthropicProvider implements AIProvider {
  private client: Anthropic;
  private model: string;

  constructor(model: string, apiKey: string) {
    this.client = new Anthropic({ apiKey });
    this.model = model;
  }

  async generate(systemPrompt: string, userPrompt: string, image?: ImageInput): Promise<string> {
    const content: Anthropic.MessageParam["content"] = image
      ? [
          {
            type: "image",
            source: {
              type: "base64",
              media_type: image.mediaType,
              data: image.base64,
            },
          },
          { type: "text", text: userPrompt },
        ]
      : userPrompt;

    const msg = await this.client.messages.create({
      model: this.model,
      max_tokens: 8192,
      system: systemPrompt,
      messages: [{ role: "user", content }],
    });

    const first = msg.content[0];
    if (first.type !== "text") throw new Error("Unexpected response type");
    return first.text;
  }
}
