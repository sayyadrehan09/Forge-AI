import { useState } from "react";
import { compareModels } from "../api/chatApi";
import MarkdownMessage from "./MarkdownMessage";

function ArenaView({ models, persona }) {
  const [prompt, setPrompt] = useState("");
  const [modelA, setModelA] = useState(
    models[0]?.id || "gemini-3.5-flash-lite"
  );
  const [modelB, setModelB] = useState(
    models[1]?.id || models[0]?.id || "gemini-2.5-flash"
  );
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const handleCompare = async (e) => {
    e.preventDefault();
    if (!prompt.trim() || running) return;

    setError("");
    setRunning(true);
    try {
      const data = await compareModels({
        prompt: prompt.trim(),
        modelA,
        modelB,
        persona,
      });
      setResult(data);
    } catch (err) {
      setError(err.message || "Comparison failed");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="arena-container">
      <form className="arena-form" onSubmit={handleCompare}>
        <div className="arena-selectors">
          <div className="arena-picker">
            <label htmlFor="arena-model-a">Model A</label>
            <select
              id="arena-model-a"
              className="persona-select"
              value={modelA}
              onChange={(e) => setModelA(e.target.value)}
              disabled={running}
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div className="arena-picker">
            <label htmlFor="arena-model-b">Model B</label>
            <select
              id="arena-model-b"
              className="persona-select"
              value={modelB}
              onChange={(e) => setModelB(e.target.value)}
              disabled={running}
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="arena-prompt-row">
          <input
            type="text"
            placeholder="Enter a prompt to compare both models side-by-side..."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            disabled={running}
          />
          <button type="submit" disabled={running || !prompt.trim()}>
            {running ? "Running..." : "Compare"}
          </button>
        </div>
      </form>

      {error && <div className="error-banner">{error}</div>}

      {result && (
        <div className="arena-grid">
          {[result.left, result.right].map((side, idx) => (
            <div key={idx} className="arena-card">
              <div className="arena-card-header">
                <strong>{side.model}</strong>
                {side.latencyMs != null && (
                  <span className="arena-latency">
                    {(side.latencyMs / 1000).toFixed(2)}s
                  </span>
                )}
              </div>
              <div className="arena-card-body">
                {side.error ? (
                  <p className="arena-error">{side.error}</p>
                ) : (
                  <MarkdownMessage content={side.reply || ""} />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default ArenaView;
