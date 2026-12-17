import express from "express";
import { createRateLimiter } from "../middleware/rateLimiter.js";
import {
  deleteDocument,
  listDocuments,
  uploadDocument,
} from "../controllers/documentController.js";

const router = express.Router();
const uploadRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 15 });

router.get("/documents", listDocuments);
router.post("/documents", uploadRateLimiter, uploadDocument);
router.delete("/documents/:id", deleteDocument);

export default router;
