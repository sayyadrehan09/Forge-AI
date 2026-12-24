import express from "express";
import { getMe, login, register } from "../controllers/authController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { createRateLimiter } from "../middleware/rateLimiter.js";
import { requireBodyFields } from "../middleware/validateRequest.js";

const router = express.Router();
const authLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 20 });

router.post("/register", authLimiter, requireBodyFields(["name", "email", "password"]), register);
router.post("/login", authLimiter, requireBodyFields(["email", "password"]), login);
router.get("/me", requireAuth, getMe);

export default router;
