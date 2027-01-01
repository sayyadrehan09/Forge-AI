import assert from "node:assert/strict";
import test from "node:test";
import { formatRagContext } from "../services/ragService.js";

test("formatRagContext returns empty string when chunks are empty", () => {
  assert.equal(formatRagContext([]), "");
  assert.equal(formatRagContext(null), "");
});

test("formatRagContext formats source headers and chunk content", () => {
  const result = formatRagContext([
    {
      documentName: "architecture.md",
      chunkIndex: 0,
      content: "ForgeAI uses a layered MERN architecture.",
    },
  ]);

  assert.match(result, /\[Source 1: architecture\.md #1\]/);
  assert.match(result, /ForgeAI uses a layered MERN architecture\./);
});
