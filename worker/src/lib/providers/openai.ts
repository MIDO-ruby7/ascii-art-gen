import OpenAI from "openai";
import type { AIProvider, ImageInput } from "./index";

export class OpenAIProvider implements AIProvider {
  private client: OpenAI;
  private model: string;

  constructor(model: string, apiKey: string) {
    this.client = new OpenAI({ apiKey });
    this.model = model;
  }

  async generate(systemPrompt: string, userPrompt: string, image?: ImageInput): Promise<string> {
    const userContent: OpenAI.Chat.ChatCompletionContentPart[] = image
      ? [
          {
            type: "image_url",
            image_url: {
              url: `data:${image.mediaType};base64,${image.base64}`,
              detail: "high",
            },
          },
          { type: "text", text: userPrompt },
        ]
      : [{ type: "text", text: userPrompt }];

    const completion = await this.client.chat.completions.create({
      model: this.model,
      max_tokens: 8192,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) throw new Error("Empty response from OpenAI");
    return content;
  }
}
