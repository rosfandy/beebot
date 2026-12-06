import { useEffect, useState } from "react";
import { fetchJson } from "../lib/api";

interface Settings {
  custom_instructions: string;
  chat_model: string;
  provider_type: "openai-compatible" | "anthropic";
  base_url: string;
  api_key: string;
  embedding_model: string;
  media_url: string;
  media_api_key: string;
  media_field: string;
}

const DEFAULTS: Settings = {
  custom_instructions: "",
  chat_model: "llama3.2",
  provider_type: "openai-compatible",
  base_url: "http://localhost:11434/v1",
  api_key: "",
  embedding_model: "nomic-embed-text",
  media_url: "",
  media_api_key: "",
  media_field: "file",
};

const input =
  "w-full bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2 text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500";

export default function Settings() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetchJson<Settings>("/api/settings")
      .then(setSettings)
      .catch((err) => {
        // render anyway with defaults — a dead API must not blank the page
        setSettings(DEFAULTS);
        setLoadError(err instanceof Error ? err.message : "Could not load settings");
      });
  }, []);

  async function save() {
    if (!settings) return;
    setSaveError(null);
    try {
      const updated = await fetchJson<Settings>("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          custom_instructions: settings.custom_instructions,
          chat_model: settings.chat_model,
          provider_type: settings.provider_type,
          base_url: settings.base_url,
          api_key: settings.api_key,
          media_url: settings.media_url,
          media_api_key: settings.media_api_key,
          media_field: settings.media_field,
        }),
      });
      setSettings(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Save failed");
    }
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
          <div className="flex items-start space-x-2 bg-amber-50 border border-amber-200 text-amber-600 rounded-xl px-3 py-2 text-xs">
            <i className="fa-solid fa-triangle-exclamation text-[10px] mt-0.5"></i>
            <span>Loaded with defaults — the server didn't respond ({loadError})</span>
          </div>
        )}

        {/* Provider */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 space-y-3">
          <label className="text-xs font-semibold text-slate-700">Chat provider</label>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: "openai-compatible", label: "OpenAI-compatible", hint: "OpenAI, Ollama, OpenRouter, Groq, LM Studio…" },
                { id: "anthropic", label: "Claude (Anthropic)", hint: "Anthropic API or compatible proxy" },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                onClick={() => setSettings({ ...settings, provider_type: p.id })}
                className={`rounded-xl border px-3 py-2.5 text-left transition-all ${
                  settings.provider_type === p.id
                    ? "border-indigo-500 bg-indigo-50/60 ring-2 ring-indigo-500/20"
                    : "border-slate-200/80 bg-slate-50 hover:border-slate-300"
                }`}
              >
                <p className={`text-xs font-semibold ${settings.provider_type === p.id ? "text-indigo-600" : "text-slate-700"}`}>
                  {p.label}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">{p.hint}</p>
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-medium text-slate-500">Provider URL</label>
            <input
              value={settings.base_url}
              onChange={(e) => setSettings({ ...settings, base_url: e.target.value })}
              placeholder={
                settings.provider_type === "anthropic"
                  ? "https://api.anthropic.com"
                  : "https://api.openai.com/v1"
              }
              className={input}
            />
            <p className="text-[10px] text-slate-400">
              For OpenAI-compatible providers include /v1 (Ollama: http://localhost:11434/v1).
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-medium text-slate-500">
              API key {settings.provider_type === "openai-compatible" && <span className="text-slate-400">(leave empty for local servers like Ollama)</span>}
            </label>
            <input
              type="password"
              value={settings.api_key}
              onChange={(e) => setSettings({ ...settings, api_key: e.target.value })}
              placeholder="sk-…"
              className={input}
            />
            <p className="text-[10px] text-slate-400">Stored locally in your SQLite database only.</p>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-medium text-slate-500">Chat model</label>
            <input
              value={settings.chat_model}
              onChange={(e) => setSettings({ ...settings, chat_model: e.target.value })}
              placeholder={settings.provider_type === "anthropic" ? "claude-sonnet-4-5" : "gpt-4o-mini / llama3.2"}
              className={input}
            />
          </div>
        </div>

        {/* Media upload */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 space-y-3">
          <label className="text-xs font-semibold text-slate-700">Media upload (optional)</label>
          <p className="text-[10px] text-slate-400 -mt-1">
            Any provider that accepts a multipart POST and returns a URL — Cloudinary, Openinary, S3 proxies, etc.
            Leave empty to keep uploads fully local (files never leave this machine).
          </p>
          <div className="space-y-1.5">
            <label className="text-[10px] font-medium text-slate-500">Upload URL</label>
            <input
              value={settings.media_url}
              onChange={(e) => setSettings({ ...settings, media_url: e.target.value })}
              placeholder="https://cdn.openinary.dev/upload or https://api.cloudinary.com/v1_1/&lt;cloud&gt;/auto/upload"
              className={input}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-medium text-slate-500">
              API key <span className="text-slate-400">(sent as Authorization: Bearer; empty = none)</span>
            </label>
            <input
              type="password"
              value={settings.media_api_key}
              onChange={(e) => setSettings({ ...settings, media_api_key: e.target.value })}
              placeholder="provider API key"
              className={input}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-medium text-slate-500">
              Multipart field name <span className="text-slate-400">(Cloudinary: file · Openinary: files)</span>
            </label>
            <input
              value={settings.media_field}
              onChange={(e) => setSettings({ ...settings, media_field: e.target.value })}
              placeholder="file"
              className={input}
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 space-y-2">
          <label className="text-xs font-semibold text-slate-700">Custom instructions</label>
          <textarea
            value={settings.custom_instructions}
            onChange={(e) => setSettings({ ...settings, custom_instructions: e.target.value })}
            placeholder="e.g. Answer in bullet points. Be concise. Use plain language."
            rows={4}
            className={`${input} resize-none`}
          />
          <p className="text-[10px] text-slate-400">Tone and formatting guidance added to every answer's system prompt.</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 space-y-2 opacity-70">
          <label className="text-xs font-semibold text-slate-700">Embedding model</label>
          <div className="flex items-center space-x-2 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
            <i className="fa-solid fa-lock text-[10px] text-slate-400"></i>
            <span className="text-xs text-slate-600">{settings.embedding_model}</span>
            <span className="text-[10px] text-slate-400 ml-auto">always runs locally via Ollama — document text never leaves your machine</span>
          </div>
        </div>

        {saveError && (
          <div className="flex items-start space-x-2 bg-rose-50 border border-rose-200 text-rose-600 rounded-xl px-3 py-2 text-xs">
            <i className="fa-solid fa-triangle-exclamation text-[10px] mt-0.5"></i>
            <span>{saveError}</span>
          </div>
        )}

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
