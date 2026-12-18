import mongoose from "mongoose";
import Document from "../models/document.js";
import DocumentChunk from "../models/documentChunk.js";
import { ingestDocument } from "../services/ragService.js";

/**
 * Upload and index a text/markdown document for RAG.
 */
export const uploadDocument = async (req, res) => {
  try {
    const { name, content } = req.body;

    if (!name || !name.trim() || !content || !content.trim()) {
      return res.status(400).json({
        error: "Document name and content are required",
      });
    }

    const document = await ingestDocument({
      userId: req.user.id,
      name,
      content,
    });

    res.status(201).json({ document });
  } catch (error) {
    console.error("Upload document error:", error.message);
    res.status(500).json({
      error: error.message || "Failed to index document",
    });
  }
};

/**
 * List uploaded knowledge-base documents.
 */
export const listDocuments = async (req, res) => {
  try {
    const documents = await Document.find({ userId: req.user.id }).sort({
      createdAt: -1,
    });
    res.json({ documents });
  } catch (error) {
    console.error("List documents error:", error.message);
    res.status(500).json({
      error: "Failed to load documents",
    });
  }
};

/**
 * Delete a document and all of its indexed chunks.
 */
export const deleteDocument = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid document ID" });
    }

    const deleted = await Document.findOneAndDelete({
      _id: id,
      userId: req.user.id,
    });
    if (!deleted) {
      return res.status(404).json({ error: "Document not found" });
    }

    await DocumentChunk.deleteMany({ documentId: id });

    res.json({
      message: "Document deleted",
      documentId: id,
    });
  } catch (error) {
    console.error("Delete document error:", error.message);
    res.status(500).json({
      error: "Failed to delete document",
    });
  }
};
