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
  const [kbOpen, setKbOpen] = useState(false);
  const kbRef = useRef<HTMLDivElement>(null);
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

  // Close the KB dropdown on outside click / Escape
  useEffect(() => {
    if (!kbOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!kbRef.current?.contains(e.target as Node)) setKbOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setKbOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [kbOpen]);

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
          <div className="relative" ref={kbRef}>
            <button
              onClick={() => setKbOpen((o) => !o)}
              className="flex items-center space-x-2 bg-white pl-3 pr-2.5 py-1.5 rounded-xl shadow-sm border border-slate-200/60 hover:border-slate-300 transition-all"
            >
              <svg width="18" height="18" viewBox="0 -3 150 150" fill="none" xmlns="http://www.w3.org/2000/svg" className="shrink-0">
                <path d="M136.331 130.878C136.331 130.878 81.7562 118.926 79.9312 118.356L79.8125 118.332L79.8187 118.32C68.4312 114.702 59.7688 105.498 57.15 94.116L55.9125 99.24C54.3188 107.622 46.7 114 37.5 114C27.1438 114 18.75 105.942 18.75 96C18.75 87.888 24.3813 81.108 32.0688 78.858L59.75 72.618C59.925 72.27 60.0625 71.904 60.25 71.568C58.9563 71.838 57.625 72 56.25 72C48.1 72 38.15 66.078 37.6 54.924C28.1 46.344 19.925 45 12.5 45V36C20.45 36 29.75 37.314 40.05 45.09C41.3375 42.936 43.05 41.064 45.125 39.588C37.5312 31.056 37.5 18.894 37.5 12.24L46.875 12V12.24C46.875 21.198 47.5937 30.96 55.0062 36.12C55.425 36.096 55.825 36 56.25 36C66.6062 36 75 44.058 75 54C75 55.32 74.8313 56.598 74.55 57.84C74.9063 57.66 75.2875 57.528 75.6437 57.36L82.15 30.762C84.5 23.394 91.5563 18 100 18C110.356 18 118.75 26.058 118.75 36C118.75 44.382 112.756 51.36 104.681 53.364L98.0062 54.858C110.594 57.522 120.606 66.738 123.85 78.654L136.331 130.878Z" fill="#FBC02D"/>
                <path opacity="0.5" d="M112.5 125.64L130.869 108.006L133.344 118.356L123.288 128.01C119.988 127.29 116.3 126.474 112.5 125.64ZM97.8688 122.406L127.506 93.954L125.031 83.604L87.1125 120.006C90.1125 120.684 93.8 121.506 97.8688 122.406ZM73.6938 115.614L120.394 70.782C118.819 68.124 116.906 65.7 114.656 63.564L66.15 110.13C68.375 112.284 70.9313 114.102 73.6938 115.614ZM55.0063 36.12C47.5938 30.96 46.875 21.204 46.875 12.24V12L37.5 12.24C37.5 18.9 37.5313 31.056 45.125 39.588C47.925 37.59 51.3125 36.36 55.0063 36.12ZM37.5 54C37.5 50.742 38.475 47.724 40.05 45.09C29.75 37.314 20.45 36 12.5 36V45C19.925 45 28.1 46.344 37.6 54.924C37.5875 54.606 37.5 54.33 37.5 54Z" fill="#000000"/>
                <path opacity="0.4" d="M55.9125 99.228C54.3188 107.622 46.7 114 37.5 114C27.1438 114 18.75 105.942 18.75 96C18.75 87.888 24.3813 81.108 32.0688 78.858L62.5 72L55.9125 99.228ZM118.75 36C118.75 26.058 110.356 18 100 18C91.5563 18 84.5 23.394 82.15 30.762L75 60L104.681 53.364C112.756 51.36 118.75 44.382 118.75 36Z" fill="white"/>
              </svg>
              <span className="text-xs font-semibold text-slate-700 max-w-[180px] truncate">
                {kbs.find((k) => k.id === kbId)?.name ?? "Choose a knowledge base…"}
              </span>
              {kbs.find((k) => k.id === kbId) && (
                <span className="text-[10px] font-normal text-slate-400 shrink-0">
                  {kbs.find((k) => k.id === kbId)!.document_count}
                </span>
              )}
              <i
                className={`fa-solid fa-chevron-down text-[9px] text-slate-400 transition-transform ${kbOpen ? "rotate-180" : ""}`}
              ></i>
            </button>

            {kbOpen && (
              <div className="absolute left-0 top-full mt-2 z-30 w-64 bg-white rounded-2xl shadow-lg shadow-slate-900/5 border border-slate-200/80 p-1.5">
                {kbs.length === 0 ? (
                  <p className="px-3 py-2.5 text-[10px] text-slate-400">
                    No knowledge bases yet — create one in the Library.
                  </p>
                ) : (
                  kbs.map((kb) => (
                    <button
                      key={kb.id}
                      onClick={() => {
                        setKbId(kb.id);
                        setKbOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs text-left transition-colors ${
                        kb.id === kbId
                          ? "bg-indigo-50/80 text-indigo-600 font-semibold"
                          : "text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <span className="truncate">{kb.name}</span>
                      <span className="flex items-center space-x-2 shrink-0 ml-2">
                        <span className="text-[10px] font-normal text-slate-400">
                          {kb.document_count} {kb.document_count === 1 ? "doc" : "docs"}
                        </span>
                        {kb.id === kbId && <i className="fa-solid fa-check text-[10px]"></i>}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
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
