import assert from "node:assert/strict";
import test from "node:test";
import { requireBodyFields } from "../middleware/validateRequest.js";

const createMockRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

test("requireBodyFields calls next() when all required fields are present", () => {
  const middleware = requireBodyFields(["email", "password"]);
  const req = { body: { email: "a@b.com", password: "secret" } };
  const res = createMockRes();
  let called = false;

  middleware(req, res, () => {
    called = true;
  });

  assert.equal(called, true);
  assert.equal(res.statusCode, 200);
});

test("requireBodyFields returns 400 when a required field is missing or blank", () => {
  const middleware = requireBodyFields(["name", "content"]);
  const req = { body: { name: "   ", content: "" } };
  const res = createMockRes();
  let called = false;

  middleware(req, res, () => {
    called = true;
  });

  assert.equal(called, false);
  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /name, content/);
});
