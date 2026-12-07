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
 * Convert stored chat messages into Gemini's content format and generate a reply.
 * @param {Array<{ role: string, content: string }>} messages
 * @param {string} [model]
 * @returns {Promise<string>}
 */
export const generateReply = async (messages, model = DEFAULT_MODEL) => {
  const contents = messages.map((msg) => ({
    role: msg.role === "assistant" ? "model" : "user",
    parts: [{ text: msg.content }],
  }));

  const response = await getAiClient().models.generateContent({
    model,
    contents,
  });

  return response.text;
};
