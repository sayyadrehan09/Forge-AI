import assert from "node:assert/strict";
import test from "node:test";
import { executeTool } from "../services/toolService.js";

test("calculate evaluates valid arithmetic expressions", async () => {
  const res = await executeTool("calculate", { expression: "(12 + 8) * 3" });
  assert.equal(res.result, 60);
});

test("calculate rejects unsafe or non-math expressions", async () => {
  const res = await executeTool("calculate", { expression: "process.exit(1)" });
  assert.ok(res.error);
});

test("get_current_time returns iso and readable timestamps", async () => {
  const res = await executeTool("get_current_time");
  assert.ok(res.iso);
  assert.ok(res.readable);
});

test("executeTool returns error for unknown tool", async () => {
  const res = await executeTool("nonexistent_tool");
  assert.match(res.error, /Unknown tool/);
});
