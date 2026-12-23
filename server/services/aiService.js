import { GoogleGenAI } from "@google/genai";
import { getModelById } from "../config/models.js";
import { generateOpenAiReply, streamOpenAiReply } from "./openaiService.js";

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
 * Build optional Gemini request config for system instructions, tools, and abort signals.
 */
const buildGenerateConfig = ({ systemInstruction, tools, signal } = {}) => {
  const config = {};
  if (systemInstruction && systemInstruction.trim()) {
    config.systemInstruction = systemInstruction.trim();
  }
  if (tools?.length) {
    config.tools = tools;
  }
  if (signal) {
    config.abortSignal = signal;
  }
  return Object.keys(config).length > 0 ? config : undefined;
};

/**
 * Generate a full reply in a single response.
 * @param {Array<{ role: string, content: string }>} messages
 * @param {{ model?: string, systemInstruction?: string }} [options]
 * @returns {Promise<string>}
 */
export const generateReply = async (messages, options = {}) => {
  const { model = DEFAULT_MODEL, systemInstruction } =
    typeof options === "string" ? { model: options } : options;

  if (getModelById(model).provider === "openai") {
    return generateOpenAiReply(messages, { model, systemInstruction });
  }

  const response = await getAiClient().models.generateContent({
    model,
    contents: toGeminiContents(messages),
    config: buildGenerateConfig({ systemInstruction }),
  });

  return response.text;
};

/**
 * Stream reply text chunks from Gemini as they are generated.
 * @param {Array<{ role: string, content: string }>} messages
 * @param {{ model?: string, systemInstruction?: string, signal?: AbortSignal }} [options]
 * @returns {AsyncGenerator<string>}
 */
export async function* streamReply(
  messages,
  { model = DEFAULT_MODEL, systemInstruction, signal } = {}
) {
  if (getModelById(model).provider === "openai") {
    yield* streamOpenAiReply(messages, { model, systemInstruction, signal });
    return;
  }

  const stream = await getAiClient().models.generateContentStream({
    model,
    contents: toGeminiContents(messages),
    config: buildGenerateConfig({ systemInstruction, signal }),
  });

  for await (const chunk of stream) {
    if (chunk.text) {
      yield chunk.text;
    }
  }
}

/**
 * Compress older conversation turns into a concise rolling summary.
 * @param {Array<{ role: string, content: string }>} messages
 * @param {string} [previousSummary]
 * @returns {Promise<string>}
 */
export const summarizeConversation = async (messages, previousSummary = "") => {
  const transcript = messages
    .map((msg) => `${msg.role === "assistant" ? "Assistant" : "User"}: ${msg.content}`)
    .join("\n\n");

  const prompt = previousSummary
    ? `Existing summary:\n${previousSummary}\n\nNewer messages to fold in:\n${transcript}`
    : `Conversation messages to summarize:\n${transcript}`;

  const summary = await generateReply(
    [{ role: "user", content: prompt }],
    {
      systemInstruction:
        "Summarize the conversation into concise bullet points (max 150 words). Preserve key facts, user goals, decisions, code/file names, and constraints.",
    }
  );

  return summary?.trim() || previousSummary;
};

/**
 * Generate vector embeddings for one or more text strings.
 * @param {string[]} texts
 * @param {string} [model]
 * @returns {Promise<number[][]>}
 */
export const generateEmbeddings = async (
  texts,
  model = "text-embedding-004"
) => {
  if (!texts?.length) return [];

  const response = await getAiClient().models.embedContent({
    model,
    contents: texts,
  });

  return (response.embeddings || []).map((item) => item.values || []);
};

/**
 * Generate a turn with optional Gemini function declarations.
 */
export const generateWithTools = async (
  contents,
  { model = DEFAULT_MODEL, systemInstruction, tools, signal } = {}
) => {
  const response = await getAiClient().models.generateContent({
    model,
    contents,
    config: buildGenerateConfig({ systemInstruction, tools, signal }),
  });

  return {
    text: response.text || "",
    functionCalls: response.functionCalls || [],
    candidateContent: response.candidates?.[0]?.content || null,
  };
};

export { toGeminiContents };
