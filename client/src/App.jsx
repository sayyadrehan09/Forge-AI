import { lazy, Suspense, useEffect, useRef, useState } from "react";
import "./App.css";
import {
  clearAllChats,
  deleteChatById,
  deleteDocumentById,
  fetchChatById,
  fetchChats,
  fetchCurrentUser,
  fetchDocuments,
  fetchModels,
  fetchPersonas,
  fetchStats,
  getStoredToken,
  renameChatById,
  setStoredToken,
  streamChatMessage,
  uploadDocument,
} from "./api/chatApi";
import AuthForm from "./components/AuthForm";
import PersonaSelector from "./components/PersonaSelector";
import Sidebar from "./components/Sidebar";

const ArenaView = lazy(() => import("./components/ArenaView"));
const MarkdownMessage = lazy(() => import("./components/MarkdownMessage"));

const FALLBACK_PERSONAS = [
  {
    id: "general",
    name: "General Assistant",
    description: "Balanced, clear, and concise everyday help",
  },
];

const FALLBACK_MODELS = [
  {
    id: "gemini-3.5-flash-lite",
    name: "Gemini 3.5 Flash-Lite",
    description: "Fastest response time for everyday chat",
  },
];

const STARTER_PROMPTS = [
  "Explain sliding-window context in LLMs",
  "Walk through Binary Search with complexity",
  "Compare REST vs Server-Sent Events",
  "What is (48 * 17) + 29?",
];

function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(() => Boolean(getStoredToken()));
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [chats, setChats] = useState([]);
  const [personas, setPersonas] = useState(FALLBACK_PERSONAS);
  const [persona, setPersona] = useState("general");
  const [models, setModels] = useState(FALLBACK_MODELS);
  const [model, setModel] = useState("gemini-3.5-flash-lite");
  const [documents, setDocuments] = useState([]);
  const [stats, setStats] = useState(null);
  const [useDocs, setUseDocs] = useState(true);
  const [useTools, setUseTools] = useState(true);
  const [arenaMode, setArenaMode] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [systemPrompt, setSystemPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingChats, setLoadingChats] = useState(true);
  const [chatId, setChatId] = useState(null);
  const [contextInfo, setContextInfo] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const messagesEndRef = useRef(null);
  const abortControllerRef = useRef(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      return;
    }

    let cancelled = false;
    fetchCurrentUser()
      .then((data) => {
        if (!cancelled) setUser(data.user);
      })
      .catch(() => {
        setStoredToken("");
      })
      .finally(() => {
        if (!cancelled) setAuthChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    const loadInitialData = async () => {
      const [chatsResult, personasResult, modelsResult, docsResult, statsResult] =
        await Promise.allSettled([
          fetchChats(),
          fetchPersonas(),
          fetchModels(),
          fetchDocuments(),
          fetchStats(),
        ]);

      if (cancelled) return;

      if (chatsResult.status === "fulfilled") {
        setChats(chatsResult.value.chats || []);
      } else {
        console.error("Load chats error:", chatsResult.reason);
        setErrorMsg("Could not load saved chats.");
      }

      if (
        personasResult.status === "fulfilled" &&
        personasResult.value.personas?.length
      ) {
        setPersonas(personasResult.value.personas);
      }

      if (
        modelsResult.status === "fulfilled" &&
        modelsResult.value.models?.length
      ) {
        setModels(modelsResult.value.models);
      }

      if (docsResult.status === "fulfilled") {
        setDocuments(docsResult.value.documents || []);
      }

      if (statsResult.status === "fulfilled") {
        setStats(statsResult.value.stats || null);
      }

      setLoadingChats(false);
    };

    loadInitialData();
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!loading) {
          setChatId(null);
          setMessages([]);
          setMessage("");
          setPersona("general");
          setModel("gemini-3.5-flash-lite");
          setSystemPrompt("");
          setContextInfo(null);
          setErrorMsg("");
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [loading]);

  const startNewChat = () => {
    setChatId(null);
    setMessages([]);
    setMessage("");
    setPersona("general");
    setModel("gemini-3.5-flash-lite");
    setSystemPrompt("");
    setContextInfo(null);
    setErrorMsg("");
  };

  const selectChat = async (selectedId) => {
    if (loading || selectedId === chatId) return;

    setErrorMsg("");
    try {
      const data = await fetchChatById(selectedId);
      const loadedMessages = data.chat.messages || [];
      setChatId(data.chat._id);
      setMessages(loadedMessages);
      setPersona(data.chat.persona || "general");
      setModel(data.chat.model || "gemini-3.5-flash-lite");
      setSystemPrompt(data.chat.systemPrompt || "");
      setContextInfo({
        totalMessages: loadedMessages.length,
        sentMessages: Math.min(loadedMessages.length, 10),
        summarizedCount: data.chat.summarizedCount || 0,
      });
    } catch (error) {
      console.error("Select chat error:", error);
      setErrorMsg("Failed to load that conversation.");
    }
  };

  const handleRenameChat = async (targetId, nextTitle) => {
    if (loading) return;

    const prevChats = chats;
    setErrorMsg("");
    setChats((prev) =>
      prev.map((c) => (c._id === targetId ? { ...c, title: nextTitle } : c))
    );

    try {
      const data = await renameChatById(targetId, nextTitle);
      setChats((prev) =>
        prev.map((c) =>
          c._id === targetId ? { ...c, title: data.chat.title } : c
        )
      );
    } catch (error) {
      console.error("Rename chat error:", error);
      setChats(prevChats);
      setErrorMsg("Failed to rename chat.");
    }
  };

  const handleDeleteChat = async (targetId) => {
    if (loading) return;

    const prevChats = chats;
    const prevState =
      targetId === chatId ? { chatId, messages, persona, model, systemPrompt, contextInfo } : null;

    setErrorMsg("");
    setChats((prev) => prev.filter((chat) => chat._id !== targetId));
    if (targetId === chatId) {
      startNewChat();
    }

    try {
      await deleteChatById(targetId);
    } catch (error) {
      console.error("Delete chat error:", error);
      setChats(prevChats);
      if (prevState) {
        setChatId(prevState.chatId);
        setMessages(prevState.messages);
        setPersona(prevState.persona);
        setModel(prevState.model);
        setSystemPrompt(prevState.systemPrompt);
        setContextInfo(prevState.contextInfo);
      }
      setErrorMsg("Failed to delete chat.");
    }
  };

  const handleClearChats = async () => {
    if (loading || chats.length === 0) return;

    const prevChats = chats;
    const prevState = { chatId, messages, persona, model, systemPrompt, contextInfo };

    setErrorMsg("");
    setChats([]);
    startNewChat();

    try {
      await clearAllChats();
    } catch (error) {
      console.error("Clear chats error:", error);
      setChats(prevChats);
      setChatId(prevState.chatId);
      setMessages(prevState.messages);
      setPersona(prevState.persona);
      setModel(prevState.model);
      setSystemPrompt(prevState.systemPrompt);
      setContextInfo(prevState.contextInfo);
      setErrorMsg("Failed to clear chats.");
    }
  };

  const handleUploadDocument = async ({ name, content }) => {
    setErrorMsg("");
    setUploadingDoc(true);
    try {
      const data = await uploadDocument({ name, content });
      if (data.document) {
        setDocuments((prev) => [data.document, ...prev]);
      }
    } catch (error) {
      console.error("Upload document error:", error);
      setErrorMsg(error.message || "Failed to upload document.");
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDeleteDocument = async (docId) => {
    setErrorMsg("");
    try {
      await deleteDocumentById(docId);
      setDocuments((prev) => prev.filter((doc) => doc._id !== docId));
    } catch (error) {
      console.error("Delete document error:", error);
      setErrorMsg("Failed to delete document.");
    }
  };

  const stopGenerating = () => {
    abortControllerRef.current?.abort();
  };

  const runPromptStream = async (userMessage, { replaceLastAssistant = false } = {}) => {
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setErrorMsg("");

    setMessages((prev) => {
      const base = replaceLastAssistant ? prev.slice(0, -1) : prev;
      return [
        ...base,
        ...(replaceLastAssistant ? [] : [{ role: "user", content: userMessage }]),
        { role: "assistant", content: "" },
      ];
    });

    setLoading(true);

    try {
      const meta = await streamChatMessage({
        message: userMessage,
        chatId,
        persona,
        model,
        systemPrompt,
        useDocs,
        useTools,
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
        if (meta.context) {
          setContextInfo(meta.context);
        }

        setMessages((prev) => {
          if (prev.length === 0) return prev;
          const updated = [...prev];
          const lastIdx = updated.length - 1;
          if (updated[lastIdx]?.role === "assistant") {
            updated[lastIdx] = {
              ...updated[lastIdx],
              model: meta.model,
              latencyMs: meta.latencyMs,
              tokens: meta.tokens,
              sources: meta.sources || [],
              toolCalls: meta.toolCalls || [],
            };
          }
          return updated;
        });

        setChats((prev) => {
          const existing = prev.find((c) => c._id === meta.chatId);
          const updatedChat = {
            _id: meta.chatId,
            title: meta.title || existing?.title || userMessage.slice(0, 50),
            persona: meta.persona || persona,
            updatedAt: new Date().toISOString(),
          };
          return [updatedChat, ...prev.filter((c) => c._id !== meta.chatId)];
        });
      }
    } catch (error) {
      if (error.name === "AbortError") {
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

        const errText = `Something went wrong: ${error.message || "Unknown error"}`;
        setMessages((prev) => {
          const updated = [...prev];
          const lastIdx = updated.length - 1;
          if (updated[lastIdx]?.role === "assistant" && !updated[lastIdx].content) {
            updated[lastIdx] = {
              ...updated[lastIdx],
              content: errText,
            };
            return updated;
          }
          return [
            ...updated,
            { role: "assistant", content: errText },
          ];
        });
      }
    } finally {
      abortControllerRef.current = null;
      setLoading(false);
    }
  };

  const sendMessage = async () => {
    if (!message.trim() || loading) return;
    const userMessage = message.trim();
    setMessage("");
    await runPromptStream(userMessage);
  };

  const regenerateLastReply = async () => {
    if (loading || messages.length < 2) return;
    const lastMsg = messages[messages.length - 1];
    const prevUserMsg = messages[messages.length - 2];
    if (lastMsg?.role !== "assistant" || prevUserMsg?.role !== "user") return;
    await runPromptStream(prevUserMsg.content, { replaceLastAssistant: true });
  };

  const handleExportMarkdown = () => {
    if (!messages.length) return;

    const activeChat = chats.find((c) => c._id === chatId);
    const title = activeChat?.title || "ForgeAI Conversation";
    const body = messages
      .map(
        (m) =>
          `### ${m.role === "user" ? "You" : "ForgeAI"}\n\n${m.content}\n`
      )
      .join("\n---\n\n");

    const markdown = `# ${title}\n\n${body}`;
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyReply = async (content, index) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 1500);
    } catch (error) {
      console.error("Copy reply failed:", error);
    }
  };

  const handleLogout = () => {
    setStoredToken("");
    setUser(null);
    setChats([]);
    setDocuments([]);
    startNewChat();
  };

  if (authChecking) {
    return <div className="auth-shell">Loading ForgeAI...</div>;
  }

  if (!user) {
    return <AuthForm onAuthenticated={setUser} />;
  }

  const activePersona = personas.find((item) => item.id === persona);

  return (
    <div className="app-shell">
      <Sidebar
        chats={chats}
        activeChatId={chatId}
        loadingChats={loadingChats}
        documents={documents}
        useDocs={useDocs}
        uploadingDoc={uploadingDoc}
        stats={stats}
        disabled={loading}
        onNewChat={startNewChat}
        onSelectChat={selectChat}
        onRenameChat={handleRenameChat}
        onDeleteChat={handleDeleteChat}
        onClearChats={handleClearChats}
        onToggleUseDocs={setUseDocs}
        onUploadDocument={handleUploadDocument}
        onDeleteDocument={handleDeleteDocument}
      />

      <main className="chat-main">
        <header className="chat-header">
          <div className="chat-header-top">
            <div>
              <h1>ForgeAI</h1>
              <span className="chat-subtitle">
                {activePersona?.description ||
                  (chatId ? "Saved conversation" : "New conversation")}
              </span>
              {contextInfo && contextInfo.totalMessages > 0 && (
                <span
                  className="context-badge"
                  title="Sliding-window context sent to the model"
                >
                  Context: {contextInfo.sentMessages}/{contextInfo.totalMessages} msgs
                  {contextInfo.summarizedCount > 0
                    ? ` • ${contextInfo.summarizedCount} summarized`
                    : ""}
                </span>
              )}
            </div>

            <PersonaSelector
              personas={personas}
              selectedPersona={persona}
              models={models}
              selectedModel={model}
              systemPrompt={systemPrompt}
              useTools={useTools}
              disabled={loading}
              onSelectPersona={setPersona}
              onSelectModel={setModel}
              onChangeSystemPrompt={setSystemPrompt}
              onToggleUseTools={setUseTools}
            />
            {!arenaMode && messages.length > 0 && (
              <button
                type="button"
                className="prompt-toggle-btn"
                onClick={handleExportMarkdown}
                disabled={loading}
                title="Download conversation as Markdown"
              >
                Export .md
              </button>
            )}
            <button
              type="button"
              className={`prompt-toggle-btn ${arenaMode ? "active" : ""}`}
              onClick={() => setArenaMode((prev) => !prev)}
              disabled={loading}
              title="Compare two models side-by-side"
            >
              {arenaMode ? "Chat Mode" : "Arena"}
            </button>
            <button
              type="button"
              className="logout-btn"
              onClick={handleLogout}
              title={`Signed in as ${user.email}`}
            >
              Logout ({user.name})
            </button>
          </div>
        </header>

        {errorMsg && <div className="error-banner">{errorMsg}</div>}

        {arenaMode ? (
          <Suspense fallback={<div className="arena-container">Loading Arena...</div>}>
            <ArenaView models={models} persona={persona} />
          </Suspense>
        ) : (
          <>
            <section className="chat-messages">
              {messages.length === 0 ? (
                <div className="empty-state">
                  <h2>What do you want to build or learn?</h2>
                  <p>
                    Choose a persona mode above, customize the system prompt, or pick
                    a starter prompt below.
                  </p>
                  <div className="starter-chips">
                    {STARTER_PROMPTS.map((starter) => (
                      <button
                        key={starter}
                        type="button"
                        className="starter-chip"
                        onClick={() => runPromptStream(starter)}
                        disabled={loading}
                      >
                        {starter}
                      </button>
                    ))}
                  </div>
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
                            <Suspense fallback={<span>{msg.content}</span>}>
                              <MarkdownMessage content={msg.content} />
                            </Suspense>
                          ) : (
                            msg.content
                          )}
                        </div>
                        {msg.role === "assistant" &&
                          !isStreamingPlaceholder &&
                          msg.toolCalls?.length > 0 && (
                            <div className="message-tools">
                              {msg.toolCalls.map((tc, tIdx) => (
                                <span
                                  key={tIdx}
                                  className="tool-pill"
                                  title={tc.result}
                                >
                                  Used tool: {tc.name}
                                </span>
                              ))}
                            </div>
                          )}
                        {msg.role === "assistant" &&
                          !isStreamingPlaceholder &&
                          msg.sources?.length > 0 && (
                            <div className="message-sources">
                              {msg.sources.map((src, sIdx) => (
                                <span key={sIdx} className="source-pill">
                                  {src.documentName} #{src.chunkIndex + 1}
                                </span>
                              ))}
                            </div>
                          )}
                        {msg.role === "assistant" && !isStreamingPlaceholder && (
                          <div className="message-meta">
                            {msg.model && <span>{msg.model}</span>}
                            {msg.latencyMs != null && (
                              <span>{(msg.latencyMs / 1000).toFixed(2)}s</span>
                            )}
                            {msg.tokens != null && (
                              <span>~{msg.tokens} tokens</span>
                            )}
                            <button
                              type="button"
                              className="regenerate-btn"
                              onClick={() => handleCopyReply(msg.content, index)}
                            >
                              {copiedIndex === index ? "Copied!" : "Copy"}
                            </button>
                            {index === messages.length - 1 && !loading && (
                              <button
                                type="button"
                                className="regenerate-btn"
                                onClick={regenerateLastReply}
                              >
                                Regenerate
                              </button>
                            )}
                          </div>
                        )}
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
          </>
        )}
      </main>
    </div>
  );
}

export default App;
