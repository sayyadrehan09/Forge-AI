import Chat from "../models/chat.js";

export const TOOL_DECLARATIONS = [
  {
    functionDeclarations: [
      {
        name: "calculate",
        description:
          "Evaluate a mathematical arithmetic expression accurately (supports +, -, *, /, %, parentheses).",
        parameters: {
          type: "OBJECT",
          properties: {
            expression: {
              type: "STRING",
              description: "The arithmetic expression to evaluate, e.g. '(12 + 8) * 3'",
            },
          },
          required: ["expression"],
        },
      },
      {
        name: "get_current_time",
        description: "Get the current date and time in ISO and readable formats.",
        parameters: {
          type: "OBJECT",
          properties: {},
        },
      },
      {
        name: "search_chats",
        description:
          "Search the user's saved ForgeAI conversations by keyword to recall past topics.",
        parameters: {
          type: "OBJECT",
          properties: {
            query: {
              type: "STRING",
              description: "Keyword or phrase to search for in past chats",
            },
          },
          required: ["query"],
        },
      },
    ],
  },
];

const safeCalculate = (expression) => {
  const cleaned = String(expression || "").trim();
  if (!cleaned || !/^[0-9+\-*/().%\s]+$/.test(cleaned)) {
    return { error: "Invalid mathematical expression" };
  }

  try {
    const result = Function(`"use strict"; return (${cleaned});`)();
    if (typeof result !== "number" || !Number.isFinite(result)) {
      return { error: "Expression did not evaluate to a finite number" };
    }
    return { expression: cleaned, result };
  } catch {
    return { error: "Could not evaluate expression" };
  }
};

const searchPastChats = async (query) => {
  const keyword = String(query || "").trim();
  if (!keyword) {
    return { matches: [] };
  }

  const regex = new RegExp(keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const chats = await Chat.find({
    $or: [{ title: regex }, { "messages.content": regex }],
  })
    .select("title updatedAt")
    .sort({ updatedAt: -1 })
    .limit(5)
    .lean();

  return {
    matches: chats.map((c) => ({
      id: String(c._id),
      title: c.title,
      updatedAt: c.updatedAt,
    })),
  };
};

/**
 * Execute a named tool requested by the model and return a JSON-serializable result.
 */
export const executeTool = async (name, args = {}) => {
  switch (name) {
    case "calculate":
      return safeCalculate(args.expression);
    case "get_current_time": {
      const now = new Date();
      return {
        iso: now.toISOString(),
        readable: now.toLocaleString("en-US", { timeZoneName: "short" }),
      };
    }
    case "search_chats":
      return searchPastChats(args.query);
    default:
      return { error: `Unknown tool: ${name}` };
  }
};
