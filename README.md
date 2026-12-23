# ForgeAI

ForgeAI is a full-stack AI platform built to explore and understand modern AI application architecture from the ground up—combining the **MERN stack**, **real-time LLM streaming**, **prompt & context engineering**, **RAG**, **tool calling**, **model telemetry**, and **production middleware**.

## Implemented Features

- **Real-Time SSE Streaming:** Streams Gemini responses token-by-token over Server-Sent Events (`POST /api/chat/stream`) with a **Stop** button (`AbortController`) to cancel mid-generation.
- **System Prompts & Persona Modes:** Switch between *General Assistant*, *Code Reviewer*, *DSA Tutor*, and *System Architect* (`GET /api/personas`), or set a custom system prompt per conversation.
- **Sliding-Window Context & Rolling Memory:** Sends the latest 10 messages verbatim and folds older turns into a rolling summary (`contextService.js`) to keep token usage bounded.
- **Multi-Model Selector & Latency Telemetry:** Switch between Gemini models (`GET /api/models`) and inspect model + response latency (`latencyMs`) on every assistant reply.
- **RAG (Chat with Your Docs):** Upload `.txt`/`.md`/code files, chunk and embed them with `text-embedding-004`, retrieve top-$k$ matches via cosine similarity, and display source citation pills.
- **Agent Tool Calling Loop:** Multi-turn function calling (`toolService.js`) supporting `calculate`, `get_current_time`, and `search_chats`, with `Used tool: ...` badges in the UI.
- **Production Hardening:** In-memory IP rate limiting, centralized 404/error handling middleware, Node unit tests (`npm test`), and Docker Compose support.

## Architecture

```text
Forge-AI/
├── docker-compose.yml
├── client/
│   ├── Dockerfile
│   └── src/
│       ├── api/chatApi.js                 # REST + SSE streaming client
│       └── components/
│           ├── KnowledgeBase.jsx          # Document upload, RAG toggle, delete
│           ├── MarkdownMessage.jsx        # GFM Markdown + copyable code blocks
│           ├── PersonaSelector.jsx        # Model, Mode, Tools, & System Prompt
│           └── Sidebar.jsx                # Chat history & Knowledge Base
└── server/
    ├── Dockerfile
    ├── config/
    │   ├── db.js                          # MongoDB connection setup
    │   ├── models.js                      # Supported Gemini models catalog
    │   └── personas.js                    # System prompt persona presets
    ├── controllers/
    │   ├── chatController.js              # Chat, SSE stream, RAG, & agent loop
    │   └── documentController.js          # Document upload, list, delete
    ├── middleware/
    │   ├── errorHandler.js                # 404 & centralized error handler
    │   └── rateLimiter.js                 # IP rate limiter for AI & upload routes
    ├── models/
    │   ├── chat.js                        # Chat & embedded message schemas
    │   ├── document.js                    # Uploaded document metadata
    │   └── documentChunk.js               # Embedded text chunks + vectors
    ├── routes/
    │   ├── chatRoutes.js
    │   └── documentRoutes.js
    ├── services/
    │   ├── aiService.js                   # Gemini SDK adapter (chat, stream, embed, tools)
    │   ├── contextService.js              # Sliding-window & rolling summary
    │   ├── ragService.js                  # Chunk ingestion & cosine retrieval
    │   └── toolService.js                 # Agent tool declarations & executors
    ├── tests/
    │   ├── ragUtils.test.js
    │   └── toolService.test.js
    └── utils/ragUtils.js
```

## Getting Started

### Option 1: Run Locally

1. Create `server/.env`:
   ```env
   PORT=5000
   MONGO_URI=your_mongodb_connection_string
   GEMINI_API_KEY=your_gemini_api_key
   JWT_SECRET=your_jwt_secret
   # Optional: enable OpenAI-compatible models (OpenAI, Groq, Ollama)
   OPENAI_API_KEY=your_openai_api_key
   OPENAI_BASE_URL=https://api.openai.com/v1
   ```
2. Start the backend & run tests:
   ```bash
   cd server
   npm install
   npm test
   node server.js
   ```
3. Start the frontend:
   ```bash
   cd client
   npm install
   npm run dev
   ```

### Option 2: Docker Compose

```bash
docker compose up --build
```
