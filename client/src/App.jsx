import { useEffect, useRef, useState } from "react";
import "./App.css";
import {
  deleteChatById,
  fetchChatById,
  fetchChats,
  sendChatMessage,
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

  const sendMessage = async () => {
    if (!message.trim() || loading) return;

    const userMessage = message.trim();
    setErrorMsg("");

    setMessages((prev) => [
      ...prev,
      {
        role: "user",
        content: userMessage,
      },
    ]);

    setMessage("");
    setLoading(true);

    try {
      const data = await sendChatMessage({
        message: userMessage,
        chatId,
      });

      setChatId(data.chatId);

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.reply,
        },
      ]);

      setChats((prev) => {
        const existing = prev.find((c) => c._id === data.chatId);
        const updatedChat = {
          _id: data.chatId,
          title: data.title || existing?.title || userMessage.slice(0, 50),
          updatedAt: new Date().toISOString(),
        };
        return [updatedChat, ...prev.filter((c) => c._id !== data.chatId)];
      });
    } catch (error) {
      console.error("Chat error:", error);

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Something went wrong ❌",
        },
      ]);
    } finally {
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
            messages.map((msg, index) => (
              <div
                key={msg._id || index}
                className={`message-row ${msg.role === "user" ? "user" : "assistant"}`}
              >
                <div className="message-bubble">
                  <div className="message-role">
                    {msg.role === "user" ? "You" : "ForgeAI"}
                  </div>
                  <div className="message-content">
                    {msg.role === "assistant" ? (
                      <MarkdownMessage content={msg.content} />
                    ) : (
                      msg.content
                    )}
                  </div>
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="message-row assistant">
              <div className="message-bubble thinking">
                <div className="message-role">ForgeAI</div>
                <div className="message-content">Thinking...</div>
              </div>
            </div>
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
          <button
            type="button"
            onClick={sendMessage}
            disabled={loading || !message.trim()}
          >
            {loading ? "Thinking..." : "Send"}
          </button>
        </footer>
      </main>
    </div>
  );
}

export default App;
