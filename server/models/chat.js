import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ["user", "assistant"],
      required: true,
    },

    content: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

const chatSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      trim: true,
      default: "New Chat",
    },

    persona: {
      type: String,
      trim: true,
      default: "general",
    },

    systemPrompt: {
      type: String,
      trim: true,
      default: "",
    },

    messages: [messageSchema],
  },
  {
    timestamps: true,
  }
);

const Chat = mongoose.model("Chat", chatSchema);

export default Chat;