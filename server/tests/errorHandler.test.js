import assert from "node:assert/strict";
import test from "node:test";
import { errorHandler, notFoundHandler } from "../middleware/errorHandler.js";

const createMockRes = () => ({
  statusCode: 200,
  body: null,
  headersSent: false,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(payload) {
    this.body = payload;
    return this;
  },
});

test("notFoundHandler returns 404 with method and URL", () => {
  const req = { method: "GET", originalUrl: "/api/unknown" };
  const res = createMockRes();

  notFoundHandler(req, res);

  assert.equal(res.statusCode, 404);
  assert.match(res.body.error, /GET \/api\/unknown/);
});

test("errorHandler returns custom statusCode and message", () => {
  const err = Object.assign(new Error("Bad payload"), { statusCode: 400 });
  const req = { method: "POST", originalUrl: "/api/chat" };
  const res = createMockRes();

  errorHandler(err, req, res, () => {});

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.error, "Bad payload");
});
