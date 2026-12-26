import assert from "node:assert/strict";
import test from "node:test";
import { createRateLimiter } from "../middleware/rateLimiter.js";

const createMockRes = () => {
  const headers = {};
  return {
    statusCode: 200,
    body: null,
    headers,
    setHeader(key, value) {
      headers[key] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
};

test("createRateLimiter allows requests up to maxRequests then returns 429", () => {
  const limiter = createRateLimiter({ windowMs: 60_000, maxRequests: 2 });
  const req = { ip: "127.0.0.1" };

  let nextCount = 0;
  limiter(req, createMockRes(), () => {
    nextCount += 1;
  });
  limiter(req, createMockRes(), () => {
    nextCount += 1;
  });

  const blockedRes = createMockRes();
  limiter(req, blockedRes, () => {
    nextCount += 1;
  });

  assert.equal(nextCount, 2);
  assert.equal(blockedRes.statusCode, 429);
  assert.ok(blockedRes.headers["Retry-After"]);
});
