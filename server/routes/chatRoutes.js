import express from "express";
import { sendMessage, testAi } from "../controllers/chatController.js";

const router = express.Router();

router.get("/ai-test", testAi);
router.post("/chat", sendMessage);

export default router;
