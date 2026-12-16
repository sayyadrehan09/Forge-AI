import { useState } from "react";

function PersonaSelector({
  personas,
  selectedPersona,
  models,
  selectedModel,
  systemPrompt,
  useTools,
  disabled,
  onSelectPersona,
  onSelectModel,
  onChangeSystemPrompt,
  onToggleUseTools,
}) {
  const [showCustomPrompt, setShowCustomPrompt] = useState(false);
  const hasCustomPrompt = Boolean(systemPrompt.trim());

  return (
    <div className="persona-controls">
      <div className="persona-bar">
        <label htmlFor="model-select" className="persona-label">
          Model
        </label>
        <select
          id="model-select"
          className="persona-select"
          value={selectedModel}
          onChange={(e) => onSelectModel(e.target.value)}
          disabled={disabled}
        >
          {models.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>

        <label htmlFor="persona-select" className="persona-label">
          Mode
        </label>
        <select
          id="persona-select"
          className="persona-select"
          value={selectedPersona}
          onChange={(e) => onSelectPersona(e.target.value)}
          disabled={disabled}
        >
          {personas.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          className={`prompt-toggle-btn ${useTools ? "active" : ""}`}
          onClick={() => onToggleUseTools(!useTools)}
          disabled={disabled}
          title="Enable agent tools (calculator, time, search chats)"
        >
          {useTools ? "Tools: On" : "Tools: Off"}
        </button>

        <button
          type="button"
          className={`prompt-toggle-btn ${hasCustomPrompt ? "active" : ""}`}
          onClick={() => setShowCustomPrompt((prev) => !prev)}
          disabled={disabled}
          title="Override system prompt for this chat"
        >
          {hasCustomPrompt ? "Custom Prompt •" : "System Prompt"}
        </button>
      </div>

      {showCustomPrompt && (
        <div className="custom-prompt-drawer">
          <textarea
            rows={2}
            className="custom-prompt-input"
            placeholder="Optional custom system prompt (overrides the selected mode)..."
            value={systemPrompt}
            onChange={(e) => onChangeSystemPrompt(e.target.value)}
            disabled={disabled}
          />
          {hasCustomPrompt && (
            <button
              type="button"
              className="clear-prompt-btn"
              onClick={() => onChangeSystemPrompt("")}
              disabled={disabled}
            >
              Reset
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default PersonaSelector;
