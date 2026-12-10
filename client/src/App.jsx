import { useEffect, useRef, useState } from "react";
import "./App.css";
import {
  deleteChatById,
  fetchChatById,
  fetchChats,
  streamChatMessage,
} from "./api/chatApi";
import Sidebar from "./components/Sidebar";
import MarkdownMessage from "./components/MarkdownMessage";

function App() {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [chats, setChats] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingChats, setLoadingChats] = useState(true);
  const [chatId, setChatId] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const messagesEndRef = useRef(null);
  const abortControllerRef = useRef(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadChats = async () => {
      try {
        const data = await fetchChats();
        if (!cancelled) {
          setChats(data.chats || []);
        }
      } catch (error) {
        console.error("Load chats error:", error);
        if (!cancelled) {
          setErrorMsg("Could not load saved chats.");
        }
      } finally {
        if (!cancelled) {
          setLoadingChats(false);
        }
      }
    };

    loadChats();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const startNewChat = () => {
    setChatId(null);
    setMessages([]);
    setMessage("");
    setErrorMsg("");
  };

  const selectChat = async (selectedId) => {
    if (loading || selectedId === chatId) return;

    setErrorMsg("");
    try {
      const data = await fetchChatById(selectedId);
      setChatId(data.chat._id);
      setMessages(data.chat.messages || []);
    } catch (error) {
      console.error("Select chat error:", error);
      setErrorMsg("Failed to load that conversation.");
    }
  };

  const handleDeleteChat = async (targetId) => {
    if (loading) return;

    setErrorMsg("");
    try {
      await deleteChatById(targetId);
      setChats((prev) => prev.filter((chat) => chat._id !== targetId));
      if (targetId === chatId) {
        startNewChat();
      }
    } catch (error) {
      console.error("Delete chat error:", error);
      setErrorMsg("Failed to delete chat.");
    }
  };

  const stopGenerating = () => {
    abortControllerRef.current?.abort();
  };

  const sendMessage = async () => {
    if (!message.trim() || loading) return;

    const userMessage = message.trim();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setErrorMsg("");

    setMessages((prev) => [
      ...prev,
      { role: "user", content: userMessage },
      { role: "assistant", content: "" },
    ]);

    setMessage("");
    setLoading(true);

    try {
      const meta = await streamChatMessage({
        message: userMessage,
        chatId,
        signal: controller.signal,
        onToken: (token) => {
          setMessages((prev) => {
            if (prev.length === 0) return prev;
            const updated = [...prev];
            const lastIdx = updated.length - 1;
            updated[lastIdx] = {
              ...updated[lastIdx],
              content: updated[lastIdx].content + token,
            };
            return updated;
          });
        },
      });

      if (meta?.chatId) {
        setChatId(meta.chatId);

        setChats((prev) => {
          const existing = prev.find((c) => c._id === meta.chatId);
          const updatedChat = {
            _id: meta.chatId,
            title: meta.title || existing?.title || userMessage.slice(0, 50),
            updatedAt: new Date().toISOString(),
          };
          return [updatedChat, ...prev.filter((c) => c._id !== meta.chatId)];
        });
      }
    } catch (error) {
      if (error.name === "AbortError") {
        // Remove empty assistant placeholder if aborted before any token arrived
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last?.role === "assistant" && !last.content) {
            return prev.slice(0, -1);
          }
          return prev;
        });

        try {
          const data = await fetchChats();
          setChats(data.chats || []);
        } catch {
          // Ignore sidebar refresh errors after manual stop
        }
      } else {
        console.error("Chat error:", error);

        setMessages((prev) => {
          const updated = [...prev];
          const lastIdx = updated.length - 1;
          if (updated[lastIdx]?.role === "assistant" && !updated[lastIdx].content) {
            updated[lastIdx] = {
              ...updated[lastIdx],
              content: "Something went wrong ❌",
            };
            return updated;
          }
          return [
            ...updated,
            { role: "assistant", content: "Something went wrong ❌" },
          ];
        });
      }
    } finally {
      abortControllerRef.current = null;
      setLoading(false);
    }
  };

  return (
    <div className="app-shell">
      <Sidebar
        chats={chats}
        activeChatId={chatId}
        loadingChats={loadingChats}
        disabled={loading}
        onNewChat={startNewChat}
        onSelectChat={selectChat}
        onDeleteChat={handleDeleteChat}
      />

      <main className="chat-main">
        <header className="chat-header">
          <h1>ForgeAI</h1>
          <span className="chat-subtitle">
            {chatId ? "Saved conversation" : "New conversation"}
          </span>
        </header>

        {errorMsg && <div className="error-banner">{errorMsg}</div>}

        <section className="chat-messages">
          {messages.length === 0 ? (
            <div className="empty-state">
              <h2>What do you want to build or learn?</h2>
              <p>Ask a question below or pick a previous chat from the sidebar.</p>
            </div>
          ) : (
            messages.map((msg, index) => {
              const isStreamingPlaceholder =
                loading &&
                index === messages.length - 1 &&
                msg.role === "assistant" &&
                !msg.content;

              return (
                <div
                  key={msg._id || index}
                  className={`message-row ${msg.role === "user" ? "user" : "assistant"}`}
                >
                  <div
                    className={`message-bubble ${isStreamingPlaceholder ? "thinking" : ""}`}
                  >
                    <div className="message-role">
                      {msg.role === "user" ? "You" : "ForgeAI"}
                    </div>
                    <div className="message-content">
                      {isStreamingPlaceholder ? (
                        "Thinking..."
                      ) : msg.role === "assistant" ? (
                        <MarkdownMessage content={msg.content} />
                      ) : (
                        msg.content
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}

          <div ref={messagesEndRef} />
        </section>

        <footer className="chat-input-bar">
          <input
            type="text"
            placeholder="Ask ForgeAI something..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                sendMessage();
              }
            }}
          />
          {loading ? (
            <button type="button" className="stop-btn" onClick={stopGenerating}>
              Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={sendMessage}
              disabled={!message.trim()}
            >
              Send
            </button>
          )}
        </footer>
      </main>
    </div>
  );
}

export default App;
