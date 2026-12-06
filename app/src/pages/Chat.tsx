import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { fetchJson, streamChat } from "../lib/api";
import type { Kb, Message } from "../types";

gsap.registerPlugin(useGSAP);

export default function Chat({
  onGoToLibrary,
  sessionId,
  onSessionChange,
}: {
  onGoToLibrary?: () => void;
  sessionId: number | null;
  onSessionChange: (id: number | null) => void;
}) {
  const [kbs, setKbs] = useState<Kb[]>([]);
  const [kbId, setKbId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const orbRef = useRef<HTMLDivElement>(null);
  // the session created by the in-flight send — don't reload the transcript over it
  const skipLoadRef = useRef<number | null>(null);

  // GPT-style idle orb: glow + core breathe in and out of phase, highlight drifts
  useGSAP(
    () => {
      gsap
        .timeline({ repeat: -1, yoyo: true, defaults: { ease: "sine.inOut" } })
        .to(".orb-glow", { opacity: 1, scale: 1.2, duration: 2.2 }, 0)
        .to(".orb-core", { scale: 1.08, duration: 1.8 }, 0)
        .to(".orb-shine", { x: 5, y: 2, rotation: -6, duration: 2.2 }, 0)
        .to(".orb-core", { scale: 1, duration: 1.8 }, 1.8)
        .to(".orb-glow", { opacity: 0.55, scale: 1, duration: 2.2 }, 2.2)
        .to(".orb-shine", { x: 0, y: 0, rotation: 0, duration: 2.2 }, 2.2);
    },
    { scope: orbRef }
  );

  useEffect(() => {
    fetchJson<Kb[]>("/api/kbs").then(setKbs).catch(() => setKbs([]));
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Switching sessions: load the persisted transcript (or clear for a fresh chat)
  useEffect(() => {
    if (sessionId === null) {
      setMessages([]);
      return;
    }
    if (skipLoadRef.current === sessionId) {
      skipLoadRef.current = null;
      return;
    }
    fetchJson<{ kb_id: number | null; messages: Message[] }>(`/api/sessions/${sessionId}/messages`)
      .then((data) => {
        setMessages(data.messages);
        if (data.kb_id) setKbId(data.kb_id);
      })
      .catch(() => setMessages([]));
  }, [sessionId]);

  async function send() {
    const text = input.trim();
    if (!text || !kbId || streaming) return;

    setInput("");
    setMessages((m) => [...m, { role: "user", content: text }, { role: "assistant", content: "" }]);
    setStreaming(true);

    const patchAssistant = (patch: (m: Message) => Message) =>
      setMessages((m) => {
        if (m.length === 0) return m; // New Chat cleared mid-stream — drop late deltas
        const next = [...m];
        next[next.length - 1] = patch(next[next.length - 1]);
        return next;
      });

    await streamChat(kbId, text, sessionId, {
      onSession: (id) => {
        if (id !== sessionId) {
          skipLoadRef.current = id;
          onSessionChange(id);
        }
      },
      onSources: (sources) => patchAssistant((m) => ({ ...m, sources })),
      onDelta: (delta) => patchAssistant((m) => ({ ...m, content: m.content + delta })),
      onDone: () => setStreaming(false),
      onError: (error) => {
        patchAssistant((m) => ({ ...m, error }));
        setStreaming(false);
      },
    });
    setStreaming(false);
  }

  const hasMessages = messages.length > 0;

  return (
    <>
      {/* Top bar */}
      <div className="h-16 px-8 flex items-center justify-between z-10">
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2 bg-white px-3.5 py-1.5 rounded-xl shadow-sm border border-slate-200/60 hover:border-slate-300 transition-all">
            <span className="w-2 h-2 rounded-full bg-indigo-600"></span>
            <select
              value={kbId ?? ""}
              onChange={(e) => setKbId(e.target.value ? Number(e.target.value) : null)}
              className="bg-transparent text-xs font-semibold text-slate-700 !border-0 !shadow-none focus:outline-none focus:!ring-0 focus:!border-transparent cursor-pointer"
            >
              <option value="" disabled>
                Choose a knowledge base…
              </option>
              {kbs.map((kb) => (
                <option key={kb.id} value={kb.id}>
                  {kb.name} ({kb.document_count})
                </option>
              ))}
            </select>
          </div>
          {streaming && (
            <span className="flex items-center space-x-1.5 text-xs text-indigo-500">
              <i className="fa-solid fa-circle-notch fa-spin text-[10px]"></i>
              <span>Thinking…</span>
            </span>
          )}
        </div>
        <button
          onClick={() => {
            setMessages([]);
            setInput("");
            onSessionChange(null);
          }}
          className="flex items-center space-x-2 bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 rounded-xl text-xs font-medium shadow-sm shadow-slate-900/10 transition-all"
        >
          <i className="fa-solid fa-plus text-[10px]"></i>
          <span>New Chat</span>
        </button>
      </div>

      {!hasMessages ? (
        <div className="flex-1 flex flex-col items-center justify-center px-4 pb-12 max-w-2xl mx-auto w-full text-center z-10">
          {/* 3D sphere graphic */}
          <div className="mb-6 relative" ref={orbRef}>
            <div className="orb-glow w-16 h-16 rounded-full bg-gradient-to-tr from-blue-400 via-indigo-300 to-purple-400 blur-md absolute inset-0 opacity-70 will-change-transform"></div>
            <div className="orb-core w-16 h-16 rounded-full bg-gradient-to-tr from-cyan-200 via-indigo-400 to-purple-500 shadow-inner flex items-center justify-center relative overflow-hidden border border-white/40 will-change-transform">
              <div className="orb-shine absolute top-1 left-2 w-5 h-3 bg-white/60 rounded-full blur-[1px] rotate-[-20deg] will-change-transform"></div>
            </div>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-slate-800 tracking-tight mb-3">
            Good Morning
            <br />
            <span className="text-indigo-600">How Can I Assist You Today?</span>
          </h1>
          {kbs.length === 0 ? (
            <p className="text-xs text-slate-500 mb-8">
              No knowledge bases yet —{" "}
              <button onClick={onGoToLibrary} className="text-indigo-600 font-medium hover:underline">
                create one in the Library
              </button>{" "}
              to start asking questions.
            </p>
          ) : (
            <p className="text-xs text-slate-400 mb-8">Pick a knowledge base above, then ask away.</p>
          )}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto px-8 pb-4">
          <div className="max-w-2xl mx-auto w-full space-y-4 py-4">
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                    m.role === "user"
                      ? "bg-indigo-600 text-white rounded-br-md"
                      : "bg-white text-slate-700 shadow-sm border border-slate-200/80 rounded-bl-md"
                  }`}
                >
                  {m.role === "assistant" ? (
                    <div className="prose prose-sm prose-slate max-w-none [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
                      <ReactMarkdown>{m.content}</ReactMarkdown>
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap">{m.content || (streaming ? "…" : "")}</p>
                  )}
                  {m.error && (
                    <div className="mt-2 flex items-start space-x-2 bg-rose-50 border border-rose-200 text-rose-600 rounded-xl px-3 py-2">
                      <i className="fa-solid fa-triangle-exclamation text-[10px] mt-0.5"></i>
                      <span>{m.error}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>
        </div>
      )}

      {/* Prompt box — pinned bottom when conversing */}
      <div className={`${hasMessages ? "" : "w-full max-w-2xl mx-auto"} px-4 ${hasMessages ? "pb-4" : "pb-12"} w-full`}>
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-3.5 text-left flex flex-col justify-between space-y-4 focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500 transition-all">
          <textarea
            className="w-full border-0 focus:ring-0 p-0 text-xs text-slate-700 placeholder-slate-400 resize-none bg-transparent disabled:opacity-50"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder={
              streaming
                ? "Waiting for the answer…"
                : kbs.length === 0
                  ? "Create a knowledge base first…"
                  : "Ask about your documents…"
            }
            rows={2}
            value={input}
            disabled={streaming}
          />
          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <span className="text-[10px] text-slate-400 px-1">
              {kbId ? "Answers come only from the selected knowledge base" : "Select a knowledge base to begin"}
            </span>
            <button
              onClick={send}
              disabled={!kbId || streaming || !input.trim()}
              className="w-8 h-8 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:hover:bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/20 transition-colors"
            >
              <i className={`fa-solid ${streaming ? "fa-circle-notch fa-spin" : "fa-arrow-up"} text-xs`}></i>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
