import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_MODEL_ID, getModelById, listModels } from "../config/models.js";

test("getModelById resolves Gemini and OpenAI-compatible models", () => {
  assert.equal(getModelById("gpt-4o-mini").provider, "openai");
  assert.equal(getModelById("gemini-2.5-flash").provider, "gemini");
});

test("getModelById falls back to default model for unknown IDs", () => {
  const fallback = getModelById("unknown-model-id");
  assert.equal(fallback.id, DEFAULT_MODEL_ID);
});

test("listModels returns all configured models with provider metadata", () => {
  const models = listModels();
  assert.ok(models.length >= 4);
  for (const model of models) {
    assert.ok(model.id);
    assert.ok(model.provider);
  }
});
