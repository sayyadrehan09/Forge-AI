const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const TOKEN_KEY = "forgeai_token";

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || "";
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

/**
 * Send an HTTP request to the ForgeAI backend and parse its JSON response.
 */
async function requestJson(path, options = {}) {
  const token = getStoredToken();
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    ...options,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Request failed");
  }

  return data;
}

export function registerUser({ name, email, password }) {
  return requestJson("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ name, email, password }),
  });
}

export function loginUser({ email, password }) {
  return requestJson("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function fetchCurrentUser() {
  return requestJson("/api/auth/me");
}

export function fetchPersonas() {
  return requestJson("/api/personas");
}

export function fetchModels() {
  return requestJson("/api/models");
}

export function fetchStats() {
  return requestJson("/api/stats");
}

export function compareModels({ prompt, modelA, modelB, persona }) {
  return requestJson("/api/arena", {
    method: "POST",
    body: JSON.stringify({ prompt, modelA, modelB, persona }),
  });
}

export function fetchDocuments() {
  return requestJson("/api/documents");
}

export function uploadDocument({ name, content }) {
  return requestJson("/api/documents", {
    method: "POST",
    body: JSON.stringify({ name, content }),
  });
}

export function deleteDocumentById(documentId) {
  return requestJson(`/api/documents/${documentId}`, {
    method: "DELETE",
  });
}

export function fetchChats() {
  return requestJson("/api/chats");
}

export function fetchChatById(chatId) {
  return requestJson(`/api/chats/${chatId}`);
}

export function deleteChatById(chatId) {
  return requestJson(`/api/chats/${chatId}`, {
    method: "DELETE",
  });
}

export function clearAllChats() {
  return requestJson("/api/chats", {
    method: "DELETE",
  });
}

export function renameChatById(chatId, title) {
  return requestJson(`/api/chats/${chatId}`, {
    method: "PATCH",
    body: JSON.stringify({ title }),
  });
}

export function sendChatMessage({
  message,
  chatId,
  persona,
  model,
  systemPrompt,
  useDocs = true,
  useTools = true,
}) {
  return requestJson("/api/chat", {
    method: "POST",
    body: JSON.stringify({
      message,
      chatId,
      persona,
      model,
      systemPrompt,
      useDocs,
      useTools,
    }),
  });
}

/**
 * Stream an assistant reply over SSE, invoking onToken for each chunk.
 */
export async function streamChatMessage({
  message,
  chatId,
  persona,
  model,
  systemPrompt,
  useDocs = true,
  useTools = true,
  signal,
  onToken,
}) {
  const token = getStoredToken();
  const response = await fetch(`${API_BASE_URL}/api/chat/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      message,
      chatId,
      persona,
      model,
      systemPrompt,
      useDocs,
      useTools,
    }),
    signal,
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || "Stream request failed");
  }

  if (!response.body) {
    throw new Error("Streaming is not supported in this browser");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let finalMeta = null;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop() || "";

    for (const eventBlock of events) {
      const lines = eventBlock.split("\n");
      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const payload = JSON.parse(line.slice(6));

        if (payload.type === "token") {
          onToken?.(payload.token);
        } else if (payload.type === "done") {
          finalMeta = {
            chatId: payload.chatId,
            title: payload.title,
            persona: payload.persona,
            model: payload.model,
            latencyMs: payload.latencyMs,
            tokens: payload.tokens,
            sources: payload.sources || [],
            toolCalls: payload.toolCalls || [],
            systemPrompt: payload.systemPrompt,
            context: payload.context,
          };
        } else if (payload.type === "error") {
          throw new Error(payload.error || "AI stream failed");
        }
      }
    }
  }

  return finalMeta;
}
