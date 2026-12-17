import assert from "node:assert/strict";
import test from "node:test";
import { chunkText, cosineSimilarity } from "../utils/ragUtils.js";

test("chunkText returns empty array for blank input", () => {
  assert.deepEqual(chunkText("   \n  "), []);
});

test("chunkText splits long text into overlapping chunks", () => {
  const text = "word ".repeat(300).trim();
  const chunks = chunkText(text, { chunkSize: 200, overlap: 40 });

  assert.ok(chunks.length > 1);
  for (const chunk of chunks) {
    assert.ok(chunk.length <= 200);
  }
});

test("cosineSimilarity computes exact similarity for orthogonal and identical vectors", () => {
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.ok(Math.abs(cosineSimilarity([2, 4], [4, 8]) - 1) < 1e-9);
  assert.equal(cosineSimilarity([1, 2], [1]), 0);
});
