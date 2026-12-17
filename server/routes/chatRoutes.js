import express from "express";
import { createRateLimiter } from "../middleware/rateLimiter.js";
import {
  deleteChat,
  getChatById,
  getChats,
  getModels,
  getPersonas,
  sendMessage,
  streamMessage,
  testAi,
} from "../controllers/chatController.js";

const router = express.Router();
const aiRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 30 });

router.get("/ai-test", testAi);
router.get("/personas", getPersonas);
router.get("/models", getModels);
router.post("/chat", aiRateLimiter, sendMessage);
router.post("/chat/stream", aiRateLimiter, streamMessage);
router.get("/chats", getChats);
router.get("/chats/:id", getChatById);
router.delete("/chats/:id", deleteChat);

export default router;
