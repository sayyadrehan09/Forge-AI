import mongoose from "mongoose";
import Chat from "../models/chat.js";
import { generateReply, streamReply } from "../services/aiService.js";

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
 * Validate incoming message payload and load or initialize the target Chat document.
 */
const resolveChatSession = async ({ message, chatId }) => {
  if (!message || !message.trim()) {
    return { status: 400, error: "Message is required" };
  }

  if (chatId) {
    if (!isValidObjectId(chatId)) {
      return { status: 400, error: "Invalid chat ID" };
    }

    const existing = await Chat.findById(chatId);
    if (!existing) {
      return { status: 404, error: "Chat not found" };
    }

    return { chat: existing };
  }

  const created = new Chat({
    title: buildChatTitle(message),
    messages: [],
  });

  return { chat: created };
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
    const chats = await Chat.find()
      .select("title createdAt updatedAt")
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

    const chat = await Chat.findById(id);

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

    const deletedChat = await Chat.findByIdAndDelete(id);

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
 * Handle an incoming chat message, persist conversation history, and return AI reply.
 */
export const sendMessage = async (req, res) => {
  try {
    const { message, chatId } = req.body;
    const resolved = await resolveChatSession({ message, chatId });

    if (resolved.error) {
      return res.status(resolved.status).json({ error: resolved.error });
    }

    const { chat } = resolved;

    chat.messages.push({
      role: "user",
      content: message.trim(),
    });

    const reply = await generateReply(chat.messages);

    chat.messages.push({
      role: "assistant",
      content: reply,
    });

    await chat.save();

    res.json({
      reply,
      chatId: chat._id,
      title: chat.title,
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
  const { message, chatId } = req.body;
  let chat;

  try {
    const resolved = await resolveChatSession({ message, chatId });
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

  let fullReply = "";

  try {
    for await (const token of streamReply(chat.messages, {
      signal: abortController.signal,
    })) {
      if (abortController.signal.aborted) {
        break;
      }
      fullReply += token;
      sendSseEvent(res, { type: "token", token });
    }

    if (fullReply.trim()) {
      chat.messages.push({
        role: "assistant",
        content: fullReply,
      });
      await chat.save();
    }

    if (!abortController.signal.aborted) {
      sendSseEvent(res, {
        type: "done",
        chatId: chat._id,
        title: chat.title,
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
      sendSseEvent(res, { type: "error", error: "AI stream failed" });
    }
  } finally {
    if (!res.writableEnded) {
      res.end();
    }
  }
};
