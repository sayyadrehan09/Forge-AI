import mongoose from "mongoose";
import { getModelById, listModels } from "../config/models.js";
import { getPersonaById, listPersonas } from "../config/personas.js";
import Chat from "../models/chat.js";
import Document from "../models/document.js";
import {
  generateReply,
  generateWithTools,
  streamReply,
  toGeminiContents,
} from "../services/aiService.js";
import { TOOL_DECLARATIONS, executeTool } from "../services/toolService.js";
import {
  buildContextPayload,
  estimateTokens,
  refreshContextSummaryIfNeeded,
} from "../services/contextService.js";
import {
  formatRagContext,
  retrieveRelevantChunks,
} from "../services/ragService.js";

const MAX_TITLE_LENGTH = 50;

/**
 * Derive a short chat title from the user's opening message.
 */
const buildChatTitle = (message) => {
  const cleaned = message.trim().replace(/\s+/g, " ");
  if (cleaned.length <= MAX_TITLE_LENGTH) {
    return cleaned;
  }
  return `${cleaned.slice(0, MAX_TITLE_LENGTH - 3)}...`;
};

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const sendSseEvent = (res, payload) => {
  if (!res.writableEnded) {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  }
};

/**
 * Resolve the effective system instruction: chat override if set, else persona preset.
 */
const resolveSystemInstruction = (chat) =>
  chat.systemPrompt?.trim() || getPersonaById(chat.persona).systemPrompt;

/**
 * Retrieve relevant knowledge-base chunks and append them to the system instruction.
 */
const enrichWithRagContext = async (message, systemInstruction, useDocs = true) => {
  if (!useDocs) {
    return { systemInstruction, sources: [] };
  }

  try {
    const chunks = await retrieveRelevantChunks(message.trim());
    if (!chunks.length) {
      return { systemInstruction, sources: [] };
    }

    const ragBlock = formatRagContext(chunks);
    const sources = chunks.map(({ documentName, chunkIndex, score }) => ({
      documentName,
      chunkIndex,
      score,
    }));

    return {
      systemInstruction: `${systemInstruction}\n\n${ragBlock}`,
      sources,
    };
  } catch (error) {
    console.warn("RAG retrieval skipped:", error.message);
    return { systemInstruction, sources: [] };
  }
};

/**
 * Validate incoming message payload and load or initialize the target Chat document.
 */
const resolveChatSession = async ({
  userId,
  message,
  chatId,
  persona,
  model,
  systemPrompt,
}) => {
  if (!message || !message.trim()) {
    return { status: 400, error: "Message is required" };
  }

  const normalizedPersona = getPersonaById(persona).id;
  const normalizedModel = getModelById(model).id;

  if (chatId) {
    if (!isValidObjectId(chatId)) {
      return { status: 400, error: "Invalid chat ID" };
    }

    const existing = await Chat.findOne({ _id: chatId, userId });
    if (!existing) {
      return { status: 404, error: "Chat not found" };
    }

    if (persona) {
      existing.persona = normalizedPersona;
    }
    if (model) {
      existing.model = normalizedModel;
    }
    if (typeof systemPrompt === "string") {
      existing.systemPrompt = systemPrompt.trim();
    }

    return { chat: existing };
  }

  const created = new Chat({
    userId,
    title: buildChatTitle(message),
    persona: normalizedPersona,
    model: normalizedModel,
    systemPrompt: typeof systemPrompt === "string" ? systemPrompt.trim() : "",
    messages: [],
  });

  return { chat: created };
};

/**
 * Return usage statistics for the authenticated user.
 */
export const getStats = async (req, res) => {
  try {
    const userId = req.user.id;
    const [chats, documentCount] = await Promise.all([
      Chat.find({ userId }).select("messages.tokens").lean(),
      Document.countDocuments({ userId }),
    ]);

    let messageCount = 0;
    let totalTokens = 0;

    for (const chat of chats) {
      const msgs = chat.messages || [];
      messageCount += msgs.length;
      for (const msg of msgs) {
        if (typeof msg.tokens === "number") {
          totalTokens += msg.tokens;
        }
      }
    }

    res.json({
      stats: {
        chats: chats.length,
        messages: messageCount,
        documents: documentCount,
        tokens: totalTokens,
      },
    });
  } catch (error) {
    console.error("Stats error:", error.message);
    res.status(500).json({ error: "Failed to load usage stats" });
  }
};

/**
 * Return available AI models for the UI selector.
 */
export const getModels = (req, res) => {
  res.json({ models: listModels() });
};

/**
 * Compare two models side-by-side on the same prompt and return replies + latency.
 */
export const compareModels = async (req, res) => {
  try {
    const { prompt, modelA, modelB, persona } = req.body;

    if (!prompt || !prompt.trim()) {
      return res.status(400).json({ error: "Prompt is required" });
    }

    const resolvedA = getModelById(modelA).id;
    const resolvedB = getModelById(modelB).id;
    const systemInstruction = getPersonaById(persona).systemPrompt;
    const messages = [{ role: "user", content: prompt.trim() }];

    const runOne = async (modelId) => {
      const startedAt = Date.now();
      const reply = await generateReply(messages, {
        model: modelId,
        systemInstruction,
      });
      return {
        model: modelId,
        reply,
        latencyMs: Date.now() - startedAt,
      };
    };

    const [resA, resB] = await Promise.allSettled([
      runOne(resolvedA),
      runOne(resolvedB),
    ]);

    res.json({
      left:
        resA.status === "fulfilled"
          ? resA.value
          : { model: resolvedA, error: resA.reason?.message || "Failed" },
      right:
        resB.status === "fulfilled"
          ? resB.value
          : { model: resolvedB, error: resB.reason?.message || "Failed" },
    });
  } catch (error) {
    console.error("Arena compare error:", error.message);
    res.status(500).json({ error: "Model comparison failed" });
  }
};

/**
 * Return available AI persona presets for the UI selector.
 */
export const getPersonas = (req, res) => {
  res.json({ personas: listPersonas() });
};

/**
 * Health/smoke-test endpoint for the Gemini integration.
 */
export const testAi = async (req, res) => {
  try {
    const reply = await generateReply([
      { role: "user", content: "Say hello to ForgeAI in one short sentence." },
    ]);

    res.json({ reply });
  } catch (error) {
    console.error("Gemini error:", error.message);

    res.status(500).json({
      error: "AI request failed",
    });
  }
};

/**
 * List saved chats for the sidebar without loading full message histories.
 */
export const getChats = async (req, res) => {
  try {
    const chats = await Chat.find({ userId: req.user.id })
      .select("title persona createdAt updatedAt")
      .sort({ updatedAt: -1 });

    res.json({ chats });
  } catch (error) {
    console.error("Fetch chats error:", error.message);

    res.status(500).json({
      error: "Failed to load chat history",
    });
  }
};

/**
 * Fetch a single chat with all of its messages.
 */
export const getChatById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        error: "Invalid chat ID",
      });
    }

    const chat = await Chat.findOne({ _id: id, userId: req.user.id });

    if (!chat) {
      return res.status(404).json({
        error: "Chat not found",
      });
    }

    res.json({ chat });
  } catch (error) {
    console.error("Fetch chat error:", error.message);

    res.status(500).json({
      error: "Failed to load chat",
    });
  }
};

/**
 * Delete a chat by ID.
 */
export const deleteChat = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        error: "Invalid chat ID",
      });
    }

    const deletedChat = await Chat.findOneAndDelete({
      _id: id,
      userId: req.user.id,
    });

    if (!deletedChat) {
      return res.status(404).json({
        error: "Chat not found",
      });
    }

    res.json({
      message: "Chat deleted",
      chatId: id,
    });
  } catch (error) {
    console.error("Delete chat error:", error.message);

    res.status(500).json({
      error: "Failed to delete chat",
    });
  }
};

/**
 * Delete all chats belonging to the authenticated user.
 */
export const clearAllChats = async (req, res) => {
  try {
    const result = await Chat.deleteMany({ userId: req.user.id });
    res.json({
      message: "All chats cleared",
      deletedCount: result.deletedCount || 0,
    });
  } catch (error) {
    console.error("Clear chats error:", error.message);
    res.status(500).json({ error: "Failed to clear chats" });
  }
};

/**
 * Rename a chat's title.
 */
export const renameChat = async (req, res) => {
  try {
    const { id } = req.params;
    const { title } = req.body;

    if (!isValidObjectId(id)) {
      return res.status(400).json({ error: "Invalid chat ID" });
    }

    if (!title || !title.trim()) {
      return res.status(400).json({ error: "Title is required" });
    }

    const updated = await Chat.findOneAndUpdate(
      { _id: id, userId: req.user.id },
      { title: title.trim().slice(0, MAX_TITLE_LENGTH) },
      { new: true }
    ).select("title updatedAt");

    if (!updated) {
      return res.status(404).json({ error: "Chat not found" });
    }

    res.json({ chat: updated });
  } catch (error) {
    console.error("Rename chat error:", error.message);
    res.status(500).json({ error: "Failed to rename chat" });
  }
};

/**
 * Handle an incoming chat message, persist conversation history, and return AI reply.
 */
const MAX_TOOL_ROUNDS = 3;

/**
 * Run a multi-turn agent loop when tools are enabled.
 */
const runAgentTurn = async ({
  contextMessages,
  model,
  systemInstruction,
  signal,
}) => {
  const contents = toGeminiContents(contextMessages);
  const executedTools = [];

  for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
    const { text, functionCalls, candidateContent } = await generateWithTools(
      contents,
      {
        model,
        systemInstruction,
        tools: TOOL_DECLARATIONS,
        signal,
      }
    );

    if (!functionCalls.length) {
      return { reply: text, toolCalls: executedTools };
    }

    contents.push(
      candidateContent || {
        role: "model",
        parts: functionCalls.map((fc) => ({ functionCall: fc })),
      }
    );

    const responseParts = [];
    for (const fc of functionCalls) {
      const result = await executeTool(fc.name, fc.args);
      executedTools.push({
        name: fc.name,
        args: fc.args || {},
        result: JSON.stringify(result),
      });
      responseParts.push({
        functionResponse: {
          name: fc.name,
          response: result,
        },
      });
    }

    contents.push({
      role: "user",
      parts: responseParts,
    });
  }

  return { reply: "", toolCalls: executedTools };
};

export const sendMessage = async (req, res) => {
  try {
    const {
      message,
      chatId,
      persona,
      model,
      systemPrompt,
      useDocs = true,
      useTools = true,
    } = req.body;
    const resolved = await resolveChatSession({
      userId: req.user.id,
      message,
      chatId,
      persona,
      model,
      systemPrompt,
    });

    if (resolved.error) {
      return res.status(resolved.status).json({ error: resolved.error });
    }

    const { chat } = resolved;
    const activeModel = getModelById(chat.model).id;

    chat.messages.push({
      role: "user",
      content: message.trim(),
    });

    const baseInstruction = resolveSystemInstruction(chat);
    const { messages: contextMessages, systemInstruction } = buildContextPayload(
      chat,
      baseInstruction
    );
    const { systemInstruction: finalInstruction, sources } =
      await enrichWithRagContext(message, systemInstruction, useDocs);

    const startedAt = Date.now();
    let reply = "";
    let toolCalls = [];

    if (useTools) {
      const agentResult = await runAgentTurn({
        contextMessages,
        model: activeModel,
        systemInstruction: finalInstruction,
      });
      reply = agentResult.reply;
      toolCalls = agentResult.toolCalls;
    } else {
      reply = await generateReply(contextMessages, {
        model: activeModel,
        systemInstruction: finalInstruction,
      });
    }
    const latencyMs = Date.now() - startedAt;
    const tokens = estimateTokens(reply);

    chat.messages.push({
      role: "assistant",
      content: reply,
      model: activeModel,
      latencyMs,
      tokens,
      sources,
      toolCalls,
    });

    await chat.save();

    if (await refreshContextSummaryIfNeeded(chat)) {
      await chat.save();
    }

    res.json({
      reply,
      chatId: chat._id,
      title: chat.title,
      persona: chat.persona,
      model: activeModel,
      latencyMs,
      tokens,
      sources,
      toolCalls,
      systemPrompt: chat.systemPrompt,
      context: buildContextPayload(chat, baseInstruction).context,
    });
  } catch (error) {
    console.error("Chat error:", error.message);

    res.status(500).json({
      error: "AI request failed",
    });
  }
};

/**
 * Stream an AI reply over Server-Sent Events (SSE) and persist the final response.
 */
export const streamMessage = async (req, res) => {
  const {
    message,
    chatId,
    persona,
    model,
    systemPrompt,
    useDocs = true,
    useTools = true,
  } = req.body;
  let chat;

  try {
    const resolved = await resolveChatSession({
      userId: req.user.id,
      message,
      chatId,
      persona,
      model,
      systemPrompt,
    });
    if (resolved.error) {
      return res.status(resolved.status).json({ error: resolved.error });
    }
    chat = resolved.chat;
  } catch (error) {
    console.error("Stream setup error:", error.message);
    return res.status(500).json({ error: "Failed to initialize chat stream" });
  }

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const abortController = new AbortController();
  res.on("close", () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  });

  chat.messages.push({
    role: "user",
    content: message.trim(),
  });

  const baseInstruction = resolveSystemInstruction(chat);
  const { messages: contextMessages, systemInstruction } = buildContextPayload(
    chat,
    baseInstruction
  );
  const { systemInstruction: finalInstruction, sources } =
    await enrichWithRagContext(message, systemInstruction, useDocs);

  const activeModel = getModelById(chat.model).id;
  const startedAt = Date.now();
  let fullReply = "";
  let toolCalls = [];

  try {
    if (useTools) {
      const agentResult = await runAgentTurn({
        contextMessages,
        model: activeModel,
        systemInstruction: finalInstruction,
        signal: abortController.signal,
      });
      fullReply = agentResult.reply;
      toolCalls = agentResult.toolCalls;
      if (fullReply && !abortController.signal.aborted) {
        sendSseEvent(res, { type: "token", token: fullReply });
      }
    } else {
      for await (const token of streamReply(contextMessages, {
        model: activeModel,
        systemInstruction: finalInstruction,
        signal: abortController.signal,
      })) {
        if (abortController.signal.aborted) {
          break;
        }
        fullReply += token;
        sendSseEvent(res, { type: "token", token });
      }
    }

    const latencyMs = Date.now() - startedAt;
    const tokens = estimateTokens(fullReply);

    if (fullReply.trim()) {
      chat.messages.push({
        role: "assistant",
        content: fullReply,
        model: activeModel,
        latencyMs,
        tokens,
        sources,
        toolCalls,
      });
      await chat.save();

      if (await refreshContextSummaryIfNeeded(chat)) {
        await chat.save();
      }
    }

    if (!abortController.signal.aborted) {
      sendSseEvent(res, {
        type: "done",
        chatId: chat._id,
        title: chat.title,
        persona: chat.persona,
        model: activeModel,
        latencyMs,
        tokens,
        sources,
        toolCalls,
        systemPrompt: chat.systemPrompt,
        context: buildContextPayload(chat, baseInstruction).context,
      });
    }
  } catch (error) {
    const wasAborted =
      abortController.signal.aborted || error.name === "AbortError";

    if (wasAborted) {
      if (fullReply.trim()) {
        chat.messages.push({
          role: "assistant",
          content: fullReply,
        });
        await chat.save().catch((saveErr) => {
          console.error("Partial stream save error:", saveErr.message);
        });
      }
    } else {
      console.error("Stream chat error:", error.message);
      sendSseEvent(res, {
        type: "error",
        error: error.message || "AI stream failed",
      });
    }
  } finally {
    if (!res.writableEnded) {
      res.end();
    }
  }
};
