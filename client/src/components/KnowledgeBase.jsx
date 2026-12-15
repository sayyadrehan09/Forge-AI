import { useRef } from "react";

function KnowledgeBase({
  documents,
  useDocs,
  uploadingDoc,
  disabled,
  onToggleUseDocs,
  onUploadDocument,
  onDeleteDocument,
}) {
  const fileInputRef = useRef(null);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const content = await file.text();
    onUploadDocument({ name: file.name, content });
  };

  return (
    <div className="kb-section">
      <div className="kb-header">
        <span className="sidebar-section-label">Knowledge Base</span>
        <label className="kb-toggle" title="Include uploaded docs in chat">
          <input
            type="checkbox"
            checked={useDocs}
            onChange={(e) => onToggleUseDocs(e.target.checked)}
            disabled={disabled}
          />
          <span>RAG</span>
        </label>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.md,.json,.csv,.js,.ts,.jsx,.tsx,.py"
        style={{ display: "none" }}
        onChange={handleFileChange}
      />

      <button
        type="button"
        className="kb-upload-btn"
        onClick={() => fileInputRef.current?.click()}
        disabled={disabled || uploadingDoc}
      >
        {uploadingDoc ? "Indexing..." : "+ Upload Doc"}
      </button>

      {documents.length > 0 && (
        <div className="kb-list">
          {documents.map((doc) => (
            <div key={doc._id} className="kb-item">
              <span className="kb-item-name" title={doc.name}>
                {doc.name} ({doc.chunkCount})
              </span>
              <button
                type="button"
                className="sidebar-delete-btn"
                onClick={() => onDeleteDocument(doc._id)}
                disabled={disabled}
                aria-label={`Delete ${doc.name}`}
                title="Delete document"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default KnowledgeBase;
