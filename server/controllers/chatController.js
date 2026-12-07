import Chat from "../models/chat.js";
import { generateReply } from "../services/aiService.js";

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
      chat = await Chat.findById(chatId);

      if (!chat) {
        return res.status(404).json({
          error: "Chat not found",
        });
      }
    } else {
      chat = new Chat({ messages: [] });
    }

    chat.messages.push({
      role: "user",
      content: message,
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
    });
  } catch (error) {
    console.error("Chat error:", error.message);

    res.status(500).json({
      error: "AI request failed",
    });
  }
};
