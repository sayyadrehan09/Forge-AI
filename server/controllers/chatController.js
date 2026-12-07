import mongoose from "mongoose";
import Chat from "../models/chat.js";
import { generateReply } from "../services/aiService.js";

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

    if (!message || !message.trim()) {
      return res.status(400).json({
        error: "Message is required",
      });
    }

    let chat;

    if (chatId) {
      if (!isValidObjectId(chatId)) {
        return res.status(400).json({
          error: "Invalid chat ID",
        });
      }

      chat = await Chat.findById(chatId);

      if (!chat) {
        return res.status(404).json({
          error: "Chat not found",
        });
      }
    } else {
      chat = new Chat({
        title: buildChatTitle(message),
        messages: [],
      });
    }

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
