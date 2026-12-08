const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

/**
 * Send an HTTP request to the ForgeAI backend and parse its JSON response.
 */
async function requestJson(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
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

export function sendChatMessage({ message, chatId }) {
  return requestJson("/api/chat", {
    method: "POST",
    body: JSON.stringify({ message, chatId }),
  });
}
