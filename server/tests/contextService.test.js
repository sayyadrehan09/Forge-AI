import assert from "node:assert/strict";
import test from "node:test";
import {
  CONTEXT_WINDOW_SIZE,
  buildContextPayload,
  estimateTokens,
} from "../services/contextService.js";

test("estimateTokens returns 0 for empty text and scales with length", () => {
  assert.equal(estimateTokens(""), 0);
  assert.equal(estimateTokens(null), 0);
  assert.equal(estimateTokens("hello world!"), 3);
});

test("buildContextPayload slices recent messages and appends summary", () => {
  const messages = Array.from({ length: CONTEXT_WINDOW_SIZE + 5 }, (_, i) => ({
    role: i % 2 === 0 ? "user" : "assistant",
    content: `msg-${i}`,
  }));

  const payload = buildContextPayload(
    {
      messages,
      summarizedCount: 4,
      contextSummary: "Discussed ForgeAI architecture.",
    },
    "Base prompt"
  );

  assert.equal(payload.messages.length, CONTEXT_WINDOW_SIZE);
  assert.equal(payload.messages[0].content, "msg-5");
  assert.match(payload.systemInstruction, /Earlier conversation memory:/);
  assert.equal(payload.context.totalMessages, CONTEXT_WINDOW_SIZE + 5);
  assert.equal(payload.context.summarizedCount, 4);
});
