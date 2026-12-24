import { summarizeConversation } from "./aiService.js";

export const CONTEXT_WINDOW_SIZE = 10;
const SUMMARY_BATCH_THRESHOLD = 4;

/**
 * Estimate token count (~4 characters per token).
 */
export const estimateTokens = (text) =>
  text ? Math.max(1, Math.ceil(String(text).length / 4)) : 0;

/**
 * Build the bounded message window and memory-augmented system instruction.
 */
export const buildContextPayload = (chat, baseSystemInstruction) => {
  const totalMessages = chat.messages.length;
  const recentMessages = chat.messages.slice(-CONTEXT_WINDOW_SIZE);
  const summarizedCount = chat.summarizedCount || 0;

  let systemInstruction = baseSystemInstruction;
  if (chat.contextSummary && chat.contextSummary.trim()) {
    systemInstruction = `${baseSystemInstruction}\n\nEarlier conversation memory:\n${chat.contextSummary.trim()}`;
  }

  return {
    messages: recentMessages,
    systemInstruction,
    context: {
      totalMessages,
      sentMessages: recentMessages.length,
      summarizedCount,
      windowSize: CONTEXT_WINDOW_SIZE,
    },
  };
};

/**
 * Summarize older messages that fall outside the sliding window in batches.
 * Returns true if the chat document was updated.
 */
export const refreshContextSummaryIfNeeded = async (chat) => {
  const cutoff = Math.max(0, chat.messages.length - CONTEXT_WINDOW_SIZE);
  const alreadySummarized = chat.summarizedCount || 0;

  if (cutoff - alreadySummarized < SUMMARY_BATCH_THRESHOLD) {
    return false;
  }

  const unsummarizedMessages = chat.messages.slice(alreadySummarized, cutoff);

  try {
    const updatedSummary = await summarizeConversation(
      unsummarizedMessages,
      chat.contextSummary || ""
    );

    chat.contextSummary = updatedSummary;
    chat.summarizedCount = cutoff;
    return true;
  } catch (error) {
    console.warn("Context summarization skipped:", error.message);
    return false;
  }
};
