import express from "express";
import {
  deleteDocument,
  listDocuments,
  uploadDocument,
} from "../controllers/documentController.js";

const router = express.Router();

router.get("/documents", listDocuments);
router.post("/documents", uploadDocument);
router.delete("/documents/:id", deleteDocument);

export default router;
