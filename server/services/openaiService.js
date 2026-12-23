import OpenAI from "openai";

let openAiClient = null;

/**
 * Lazily initialize and return the OpenAI-compatible SDK client.
 */
const getOpenAiClient = () => {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not configured on the server");
  }

  if (!openAiClient) {
    openAiClient = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      ...(process.env.OPENAI_BASE_URL
        ? { baseURL: process.env.OPENAI_BASE_URL }
        : {}),
    });
  }

  return openAiClient;
};

const toOpenAiMessages = (messages, systemInstruction) => {
  const formatted = [];
  if (systemInstruction && systemInstruction.trim()) {
    formatted.push({ role: "system", content: systemInstruction.trim() });
  }
  for (const msg of messages) {
    formatted.push({
      role: msg.role === "assistant" ? "assistant" : "user",
      content: msg.content,
    });
  }
  return formatted;
};

/**
 * Generate a full reply using an OpenAI-compatible chat completions endpoint.
 */
export const generateOpenAiReply = async (
  messages,
  { model = "gpt-4o-mini", systemInstruction } = {}
) => {
  const response = await getOpenAiClient().chat.completions.create({
    model,
    messages: toOpenAiMessages(messages, systemInstruction),
  });

  return response.choices?.[0]?.message?.content || "";
};

/**
 * Stream reply text chunks from an OpenAI-compatible chat completions endpoint.
 */
export async function* streamOpenAiReply(
  messages,
  { model = "gpt-4o-mini", systemInstruction, signal } = {}
) {
  const stream = await getOpenAiClient().chat.completions.create(
    {
      model,
      messages: toOpenAiMessages(messages, systemInstruction),
      stream: true,
    },
    signal ? { signal } : undefined
  );

  for await (const chunk of stream) {
    const token = chunk.choices?.[0]?.delta?.content;
    if (token) {
      yield token;
    }
  }
}
