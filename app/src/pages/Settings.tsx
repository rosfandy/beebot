import { useEffect, useState } from "react";
import { fetchJson } from "../lib/api";
import type { Kb } from "../types";

interface Settings {
  custom_instructions: string;
  chat_model: string;
  embedding_model: string;
}

export default function Settings() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [models, setModels] = useState<string[] | null>(null);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetchJson<Settings>("/api/settings")
      .then(setSettings)
      .catch((err) => {
        // render anyway with defaults — a dead API must not blank the page
        setSettings({ custom_instructions: "", chat_model: "llama3.2", embedding_model: "nomic-embed-text" });
        setLoadError(err instanceof Error ? err.message : "Could not load settings");
      });
    fetchJson<{ models: string[] }>("/api/settings/models")
      .then((r) => setModels(r.models))
      .catch((err) => setModelsError(err instanceof Error ? err.message : "Could not load models"));
  }, []);

  async function save() {
    if (!settings) return;
    const updated = await fetchJson<Settings>("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ custom_instructions: settings.custom_instructions, chat_model: settings.chat_model }),
    });
    setSettings(updated);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  if (!settings) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <i className="fa-solid fa-circle-notch fa-spin text-slate-300"></i>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-8 py-6">
      <div className="max-w-2xl mx-auto w-full space-y-4">
        <div className="mb-6">
          <h2 className="text-lg font-bold text-slate-800 tracking-tight">Settings</h2>
          <p className="text-[10px] text-slate-400">Applied to every chat answer</p>
        </div>

        {loadError && (
          <div className="flex items-start space-x-2 bg-amber-50 border border-amber-200 text-amber-600 rounded-xl px-3 py-2 text-xs mb-4">
            <i className="fa-solid fa-triangle-exclamation text-[10px] mt-0.5"></i>
            <span>Loaded with defaults — the server didn't respond ({loadError})</span>
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 space-y-2">
          <label className="text-xs font-semibold text-slate-700">Custom instructions</label>
          <textarea
            value={settings.custom_instructions}
            onChange={(e) => setSettings({ ...settings, custom_instructions: e.target.value })}
            placeholder="e.g. Answer in bullet points. Be concise. Use plain language."
            rows={4}
            className="w-full bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2 text-xs text-slate-700 placeholder-slate-400 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
          <p className="text-[10px] text-slate-400">Tone and formatting guidance added to every answer's system prompt.</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 space-y-2">
          <label className="text-xs font-semibold text-slate-700">Chat model</label>
          {modelsError ? (
            <div className="flex items-start space-x-2 bg-amber-50 border border-amber-200 text-amber-600 rounded-xl px-3 py-2 text-xs">
              <i className="fa-solid fa-triangle-exclamation text-[10px] mt-0.5"></i>
              <span>{modelsError}</span>
            </div>
          ) : models === null ? (
            <p className="text-xs text-slate-400 px-1">
              <i className="fa-solid fa-circle-notch fa-spin mr-1.5"></i>Loading installed models…
            </p>
          ) : (
            <select
              value={settings.chat_model}
              onChange={(e) => setSettings({ ...settings, chat_model: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer"
            >
              {models.length === 0 && <option value={settings.chat_model}>{settings.chat_model} (not pulled yet)</option>}
              {models.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
              {!models.includes(settings.chat_model) && models.length > 0 && (
                <option value={settings.chat_model}>{settings.chat_model} (saved)</option>
              )}
            </select>
          )}
          <p className="text-[10px] text-slate-400">Only locally installed Ollama models are listed (ollama pull &lt;model&gt;).</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 space-y-2 opacity-70">
          <label className="text-xs font-semibold text-slate-700">Embedding model</label>
          <div className="flex items-center space-x-2 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
            <i className="fa-solid fa-lock text-[10px] text-slate-400"></i>
            <span className="text-xs text-slate-600">{settings.embedding_model}</span>
            <span className="text-[10px] text-slate-400 ml-auto">read-only — changing it requires re-ingesting all documents</span>
          </div>
        </div>

        <div className="flex items-center justify-end space-x-3">
          {saved && (
            <span className="flex items-center space-x-1.5 text-xs text-emerald-600">
              <i className="fa-solid fa-check text-[10px]"></i>
              <span>Saved</span>
            </span>
          )}
          <button
            onClick={save}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-xs font-medium shadow-sm shadow-indigo-500/20 transition-colors"
          >
            Save settings
          </button>
        </div>
      </div>
    </div>
  );
}
