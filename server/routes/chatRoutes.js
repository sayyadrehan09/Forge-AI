import express from "express";
import {
  deleteChat,
  getChatById,
  getChats,
  sendMessage,
  streamMessage,
  testAi,
} from "../controllers/chatController.js";

const router = express.Router();

router.get("/ai-test", testAi);
router.post("/chat", sendMessage);
router.post("/chat/stream", streamMessage);
router.get("/chats", getChats);
router.get("/chats/:id", getChatById);
router.delete("/chats/:id", deleteChat);

export default router;
