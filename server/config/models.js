export const DEFAULT_MODEL_ID = "gemini-3.5-flash-lite";

export const MODELS = [
  {
    id: "gemini-3.5-flash-lite",
    name: "Gemini 3.5 Flash-Lite",
    provider: "gemini",
    description: "Fastest response time for everyday chat",
  },
  {
    id: "gemini-2.5-flash",
    name: "Gemini 2.5 Flash",
    provider: "gemini",
    description: "Balanced speed and reasoning quality",
  },
  {
    id: "gemini-2.5-pro",
    name: "Gemini 2.5 Pro",
    provider: "gemini",
    description: "Deeper reasoning for complex coding & architecture",
  },
  {
    id: "gpt-4o-mini",
    name: "GPT-4o Mini (OpenAI)",
    provider: "openai",
    description: "OpenAI-compatible fast model (requires OPENAI_API_KEY)",
  },
];

const MODEL_MAP = new Map(MODELS.map((model) => [model.id, model]));

/**
 * Resolve a model by ID, falling back to the default model.
 */
export const getModelById = (id) =>
  MODEL_MAP.get(id) || MODEL_MAP.get(DEFAULT_MODEL_ID);

/**
 * Return available models for the UI selector.
 */
export const listModels = () => MODELS.map((model) => ({ ...model }));
