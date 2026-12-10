import { GoogleGenAI } from "@google/genai";

const DEFAULT_MODEL = "gemini-3.5-flash-lite";

let aiClient = null;

/**
 * Lazily initialize and return the Gemini SDK client.
 */
const getAiClient = () => {
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });
  }
  return aiClient;
};

/**
 * Convert stored chat messages into Gemini's content format.
 * @param {Array<{ role: string, content: string }>} messages
 */
const toGeminiContents = (messages) =>
  messages.map((msg) => ({
    role: msg.role === "assistant" ? "model" : "user",
    parts: [{ text: msg.content }],
  }));

/**
 * Generate a full reply in a single response.
 * @param {Array<{ role: string, content: string }>} messages
 * @param {string} [model]
 * @returns {Promise<string>}
 */
export const generateReply = async (messages, model = DEFAULT_MODEL) => {
  const response = await getAiClient().models.generateContent({
    model,
    contents: toGeminiContents(messages),
  });

  return response.text;
};

/**
 * Stream reply text chunks from Gemini as they are generated.
 * @param {Array<{ role: string, content: string }>} messages
 * @param {{ model?: string, signal?: AbortSignal }} [options]
 * @returns {AsyncGenerator<string>}
 */
export async function* streamReply(
  messages,
  { model = DEFAULT_MODEL, signal } = {}
) {
  const stream = await getAiClient().models.generateContentStream({
    model,
    contents: toGeminiContents(messages),
    config: signal ? { abortSignal: signal } : undefined,
  });

  for await (const chunk of stream) {
    if (chunk.text) {
      yield chunk.text;
    }
  }
}
