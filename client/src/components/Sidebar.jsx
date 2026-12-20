import KnowledgeBase from "./KnowledgeBase";

function Sidebar({
  chats,
  activeChatId,
  loadingChats,
  documents,
  useDocs,
  uploadingDoc,
  disabled,
  onNewChat,
  onSelectChat,
  onRenameChat,
  onDeleteChat,
  onToggleUseDocs,
  onUploadDocument,
  onDeleteDocument,
}) {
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

      <div className="sidebar-section-label">Recent Chats</div>

      <div className="sidebar-list">
        {loadingChats ? (
          <p className="sidebar-empty">Loading chats...</p>
        ) : chats.length === 0 ? (
          <p className="sidebar-empty">No saved chats yet.</p>
        ) : (
          chats.map((chat) => {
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
    </aside>
  );
}

export default Sidebar;
