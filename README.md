# ForgeAI

ForgeAI is a full-stack AI platform built to explore and understand modern AI application architecture from the ground up—combining the **MERN stack**, **real-time LLM streaming**, **prompt & context engineering**, **RAG**, **tool calling**, and **model experimentation**.

## Goal

The goal of ForgeAI is not just to call an AI API, but to build and understand production-style AI application architecture step by step.

## Implemented Features

- **Real-Time SSE Streaming:** Streams Gemini responses token-by-token over Server-Sent Events (`POST /api/chat/stream`) with a **Stop** button (`AbortController`) to cancel mid-generation.
- **Persistent Chat History:** Conversations are stored in MongoDB with auto-generated titles from the opening prompt, plus a sidebar to browse, reopen, and delete chats.
- **Rich Markdown & Code Blocks:** Renders assistant replies with GitHub-Flavored Markdown (`react-markdown` + `remark-gfm`), syntax-highlighted code blocks (`react-syntax-highlighter`), and one-click code copying.
- **Layered Backend Architecture:** Separates database configuration, Mongoose models, Gemini SDK service integration, controllers, and Express routes.
- **Environment-Configurable Client API:** Centralizes HTTP and SSE requests in `client/src/api/chatApi.js` using `VITE_API_URL`.

## Tech Stack

- **Frontend:** React 19, Vite, CSS, `react-markdown`, `remark-gfm`, `react-syntax-highlighter`
- **Backend:** Node.js, Express 5, Server-Sent Events (SSE)
- **Database:** MongoDB, Mongoose
- **AI / LLM:** Google Gemini (`@google/genai`, `gemini-3.5-flash-lite`)

## Architecture

```text
Forge-AI/
├── client/
│   ├── index.html
│   └── src/
│       ├── api/
│       │   └── chatApi.js             # REST + SSE streaming client
│       ├── components/
│       │   ├── MarkdownMessage.jsx    # Markdown + syntax-highlighted copyable code
│       │   └── Sidebar.jsx            # Chat history navigation & delete
│       ├── App.jsx                    # Chat state & streaming orchestration
│       ├── App.css
│       └── index.css
└── server/
    ├── config/
    │   └── db.js                      # MongoDB connection setup
    ├── controllers/
    │   └── chatController.js          # Request validation, persistence, SSE stream
    ├── models/
    │   └── chat.js                    # Chat & embedded message Mongoose schemas
    ├── routes/
    │   └── chatRoutes.js              # /api routes
    ├── services/
    │   └── aiService.js               # Gemini SDK adapter (generateReply & streamReply)
    └── server.js                      # Express app bootstrap & middleware
```

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service health check |
| `GET` | `/api/test` | Basic backend connectivity check |
| `GET` | `/api/ai-test` | Smoke test for Gemini integration |
| `GET` | `/api/chats` | List saved chats (`title`, timestamps) |
| `GET` | `/api/chats/:id` | Fetch a single chat and its messages |
| `DELETE` | `/api/chats/:id` | Delete a chat by ID |
| `POST` | `/api/chat` | Send a message and receive a full JSON reply |
| `POST` | `/api/chat/stream` | Stream an assistant reply over SSE (`token`, `done`, `error`) |

## Getting Started

### 1. Backend Setup

Create `server/.env`:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
GEMINI_API_KEY=your_gemini_api_key
```

Install dependencies and start the server:

```bash
cd server
npm install
node server.js
```

### 2. Frontend Setup

Optionally create `client/.env` (defaults to `http://localhost:5000`):

```env
VITE_API_URL=http://localhost:5000
```

Install dependencies and start Vite:

```bash
cd client
npm install
npm run dev
```

## Roadmap

- System prompts & persona modes per conversation
- Sliding-window context management & rolling summaries
- Multi-model provider abstraction (Gemini + OpenAI-compatible models) & latency/token telemetry
- Document upload, chunking, embeddings, and RAG citations
- Tool calling & agent execution loop
- JWT authentication, rate limiting, and tests
