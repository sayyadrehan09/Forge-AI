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

    model: {
      type: String,
      default: "",
    },

    latencyMs: {
      type: Number,
      default: null,
    },

    tokens: {
      type: Number,
      default: null,
    },

    sources: [
      {
        documentName: String,
        chunkIndex: Number,
        score: Number,
      },
    ],

    toolCalls: [
      {
        name: String,
        args: mongoose.Schema.Types.Mixed,
        result: String,
      },
    ],
  },
  {
    timestamps: true,
  }
);

const chatSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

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

    model: {
      type: String,
      trim: true,
      default: "gemini-3.5-flash-lite",
    },

    systemPrompt: {
      type: String,
      trim: true,
      default: "",
    },

    contextSummary: {
      type: String,
      trim: true,
      default: "",
    },

    summarizedCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    messages: [messageSchema],
  },
  {
    timestamps: true,
  }
);

const Chat = mongoose.model("Chat", chatSchema);

export default Chat;