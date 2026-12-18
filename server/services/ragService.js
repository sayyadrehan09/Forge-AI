import Document from "../models/document.js";
import DocumentChunk from "../models/documentChunk.js";
import { chunkText, cosineSimilarity } from "../utils/ragUtils.js";
import { generateEmbeddings } from "./aiService.js";

/**
 * Chunk a document, embed each chunk, and persist both Document and DocumentChunks.
 */
export const ingestDocument = async ({ userId, name, content }) => {
  const chunks = chunkText(content);
  if (chunks.length === 0) {
    throw new Error("Document has no readable text content");
  }

  const embeddings = await generateEmbeddings(chunks);
  const document = await Document.create({
    userId,
    name: name.trim(),
    size: Buffer.byteLength(content, "utf8"),
    chunkCount: chunks.length,
  });

  const chunkDocs = chunks.map((chunkContent, index) => ({
    documentId: document._id,
    documentName: document.name,
    chunkIndex: index,
    content: chunkContent,
    embedding: embeddings[index] || [],
  }));

  await DocumentChunk.insertMany(chunkDocs);
  return document;
};

/**
 * Retrieve the top-K most relevant document chunks for a user query.
 */
export const retrieveRelevantChunks = async (
  query,
  { topK = 3, minScore = 0.25 } = {}
) => {
  const allChunks = await DocumentChunk.find().lean();
  if (allChunks.length === 0) {
    return [];
  }

  const [queryEmbedding] = await generateEmbeddings([query]);
  if (!queryEmbedding?.length) {
    return [];
  }

  return allChunks
    .map((chunk) => ({
      documentId: chunk.documentId,
      documentName: chunk.documentName,
      chunkIndex: chunk.chunkIndex,
      content: chunk.content,
      score: Number(cosineSimilarity(queryEmbedding, chunk.embedding).toFixed(4)),
    }))
    .filter((item) => item.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
};

/**
 * Format retrieved chunks into a grounded context block for the system prompt.
 */
export const formatRagContext = (chunks) => {
  if (!chunks?.length) return "";

  const formatted = chunks
    .map(
      (chunk, idx) =>
        `[Source ${idx + 1}: ${chunk.documentName} #${chunk.chunkIndex + 1}]\n${chunk.content}`
    )
    .join("\n\n");

  return `Use the following knowledge base excerpts when relevant, and cite them naturally:\n\n${formatted}`;
};
