import express from "express";
import { requireAuth } from "../middleware/authMiddleware.js";
import { createRateLimiter } from "../middleware/rateLimiter.js";
import {
  clearAllChats,
  compareModels,
  deleteChat,
  getChatById,
  getChats,
  getModels,
  getPersonas,
  getStats,
  renameChat,
  sendMessage,
  streamMessage,
  testAi,
} from "../controllers/chatController.js";

const router = express.Router();
const aiRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 30 });

router.get("/ai-test", testAi);
router.get("/personas", getPersonas);
router.get("/models", getModels);
router.get("/stats", requireAuth, getStats);
router.post("/chat", requireAuth, aiRateLimiter, sendMessage);
router.post("/chat/stream", requireAuth, aiRateLimiter, streamMessage);
router.post("/arena", requireAuth, aiRateLimiter, compareModels);
router.get("/chats", requireAuth, getChats);
router.delete("/chats", requireAuth, clearAllChats);
router.get("/chats/:id", requireAuth, getChatById);
router.patch("/chats/:id", requireAuth, renameChat);
router.delete("/chats/:id", requireAuth, deleteChat);

export default router;
