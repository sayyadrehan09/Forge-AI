import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_PERSONA_ID,
  getPersonaById,
  listPersonas,
} from "../config/personas.js";

test("getPersonaById returns matching persona and falls back to default", () => {
  assert.equal(getPersonaById("code-reviewer").id, "code-reviewer");
  assert.equal(getPersonaById("unknown-persona").id, DEFAULT_PERSONA_ID);
});

test("listPersonas returns public metadata without exposing systemPrompt", () => {
  const personas = listPersonas();
  assert.ok(personas.length >= 4);
  for (const p of personas) {
    assert.ok(p.id);
    assert.ok(p.name);
    assert.ok(p.description);
    assert.equal("systemPrompt" in p, false);
  }
});
