import { useState } from "react";
import KnowledgeBase from "./KnowledgeBase";

function Sidebar({
  chats,
  activeChatId,
  loadingChats,
  documents,
  useDocs,
  uploadingDoc,
  stats,
  disabled,
  onNewChat,
  onSelectChat,
  onRenameChat,
  onDeleteChat,
  onClearChats,
  onToggleUseDocs,
  onUploadDocument,
  onDeleteDocument,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const filteredChats = searchQuery.trim()
    ? chats.filter((c) =>
        (c.title || "New Chat")
          .toLowerCase()
          .includes(searchQuery.trim().toLowerCase())
      )
    : chats;

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="brand">
          <span className="brand-dot" />
          <span>ForgeAI</span>
        </div>
        <button
          type="button"
          className="new-chat-btn"
          onClick={onNewChat}
          disabled={disabled}
        >
          + New Chat
        </button>
      </div>

      <div className="kb-header">
        <span className="sidebar-section-label">Recent Chats</span>
        {chats.length > 0 && (
          <button
            type="button"
            className="clear-chats-btn"
            onClick={() => {
              if (window.confirm("Delete all saved chats?")) {
                onClearChats();
              }
            }}
            disabled={disabled}
            title="Delete all chats"
          >
            Clear All
          </button>
        )}
      </div>

      <div className="sidebar-search-wrap">
        <input
          type="search"
          className="sidebar-search"
          placeholder="Filter chats..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        {searchQuery && (
          <button
            type="button"
            className="sidebar-search-clear"
            onClick={() => setSearchQuery("")}
            aria-label="Clear chat filter"
            title="Clear filter"
          >
            ×
          </button>
        )}
      </div>

      <div className="sidebar-list">
        {loadingChats ? (
          <p className="sidebar-empty">Loading chats...</p>
        ) : filteredChats.length === 0 ? (
          <p className="sidebar-empty">
            {searchQuery.trim() ? "No matching chats." : "No saved chats yet."}
          </p>
        ) : (
          filteredChats.map((chat) => {
            const isActive = chat._id === activeChatId;
            return (
              <div
                key={chat._id}
                className={`sidebar-item ${isActive ? "active" : ""}`}
              >
                <button
                  type="button"
                  className="sidebar-item-btn"
                  onClick={() => onSelectChat(chat._id)}
                  disabled={disabled}
                  title={chat.title || "New Chat"}
                >
                  {chat.title || "New Chat"}
                </button>
                <button
                  type="button"
                  className="sidebar-delete-btn"
                  onClick={() => {
                    const nextTitle = window.prompt(
                      "Rename chat:",
                      chat.title || "New Chat"
                    );
                    if (nextTitle && nextTitle.trim()) {
                      onRenameChat(chat._id, nextTitle.trim());
                    }
                  }}
                  disabled={disabled}
                  aria-label={`Rename ${chat.title || "chat"}`}
                  title="Rename chat"
                >
                  ✎
                </button>
                <button
                  type="button"
                  className="sidebar-delete-btn"
                  onClick={() => onDeleteChat(chat._id)}
                  disabled={disabled}
                  aria-label={`Delete ${chat.title || "chat"}`}
                  title="Delete chat"
                >
                  ×
                </button>
              </div>
            );
          })
        )}
      </div>

      <KnowledgeBase
        documents={documents}
        useDocs={useDocs}
        uploadingDoc={uploadingDoc}
        disabled={disabled}
        onToggleUseDocs={onToggleUseDocs}
        onUploadDocument={onUploadDocument}
        onDeleteDocument={onDeleteDocument}
      />

      {stats && (
        <div className="sidebar-stats">
          <span>{stats.chats} chats</span>
          <span>•</span>
          <span>{stats.messages} msgs</span>
          <span>•</span>
          <span>~{stats.tokens} tok</span>
        </div>
      )}
    </aside>
  );
}

export default Sidebar;
