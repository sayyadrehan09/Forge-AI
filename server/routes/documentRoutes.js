import express from "express";
import { requireAuth } from "../middleware/authMiddleware.js";
import { createRateLimiter } from "../middleware/rateLimiter.js";
import { requireBodyFields } from "../middleware/validateRequest.js";
import {
  deleteDocument,
  listDocuments,
  uploadDocument,
} from "../controllers/documentController.js";

const router = express.Router();
const uploadRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 15 });

router.get("/documents", requireAuth, listDocuments);
router.post("/documents", requireAuth, uploadRateLimiter, requireBodyFields(["name", "content"]), uploadDocument);
router.delete("/documents/:id", requireAuth, deleteDocument);

export default router;
