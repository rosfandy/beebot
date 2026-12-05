import { useCallback, useEffect, useRef, useState } from "react";
import { fetchJson } from "../lib/api";
import type { DocumentRow, Kb } from "../types";

const ACCEPTED = ".md,.txt"; // .pdf joins in U8

function StatusBadge({ doc }: { doc: DocumentRow }) {
  const styles: Record<DocumentRow["status"], string> = {
    processing: "bg-indigo-50 text-indigo-600",
    ready: "bg-emerald-50 text-emerald-600",
    failed: "bg-rose-50 text-rose-600",
  };
  const icons: Record<DocumentRow["status"], string> = {
    processing: "fa-circle-notch fa-spin",
    ready: "fa-check",
    failed: "fa-triangle-exclamation",
  };
  return (
    <span className={`inline-flex items-center space-x-1.5 rounded-lg px-2 py-1 text-[10px] font-medium ${styles[doc.status]}`} title={doc.error ?? undefined}>
      <i className={`fa-solid ${icons[doc.status]} text-[9px]`}></i>
      <span className="capitalize">{doc.status}</span>
    </span>
  );
}

export default function Library() {
  const [kbs, setKbs] = useState<Kb[]>([]);
  const [openKb, setOpenKb] = useState<Kb | null>(null);
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [newKbName, setNewKbName] = useState("");
  const [creating, setCreating] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [pasteName, setPasteName] = useState("");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadKbs = useCallback(() => fetchJson<Kb[]>("/api/kbs").then(setKbs).catch(() => setKbs([])), []);

  const loadDocuments = useCallback((kb: Kb) => {
    fetchJson<DocumentRow[]>(`/api/kbs/${kb.id}/documents`)
      .then(setDocuments)
      .catch(() => setDocuments([]));
  }, []);

  useEffect(() => {
    loadKbs();
  }, [loadKbs]);

  // poll while anything is still processing
  useEffect(() => {
    if (!openKb || !documents.some((d) => d.status === "processing")) return;
    const t = setInterval(() => loadDocuments(openKb), 2000);
    return () => clearInterval(t);
  }, [openKb, documents, loadDocuments]);

  async function createKb() {
    const name = newKbName.trim();
    if (!name) return;
    try {
      const kb = await fetchJson<Kb>("/api/kbs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      setNewKbName("");
      setCreating(false);
      await loadKbs();
      setOpenKb(kb);
      setDocuments([]);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Create failed");
    }
  }

  async function uploadFile(kb: Kb, file: File) {
    setUploadError(null);
    const ext = `.${file.name.split(".").pop()?.toLowerCase() ?? ""}`;
    if (!ACCEPTED.split(",").includes(ext)) {
      setUploadError(`Unsupported file type "${ext}" — allowed: ${ACCEPTED.split(",").join(", ")}`);
      return;
    }
    const form = new FormData();
    form.append("file", file);
    try {
      await fetchJson<DocumentRow>(`/api/kbs/${kb.id}/documents/file`, { method: "POST", body: form });
      loadDocuments(kb);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    }
  }

  async function pasteInto(kb: Kb) {
    setUploadError(null);
    if (!pasteText.trim()) {
      setUploadError("Paste some text first");
      return;
    }
    try {
      await fetchJson<DocumentRow>(`/api/kbs/${kb.id}/documents/text`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: pasteText, name: pasteName.trim() || undefined }),
      });
      setPasteText("");
      setPasteName("");
      loadDocuments(kb);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Paste failed");
    }
  }

  async function deleteDocument(kb: Kb, doc: DocumentRow) {
    if (!window.confirm(`Delete "${doc.name}"?`)) return;
    await fetchJson(`/api/documents/${doc.id}`, { method: "DELETE" }).catch(() => null);
    loadDocuments(kb);
  }

  async function deleteKb(kb: Kb) {
    if (!window.confirm(`Delete knowledge base "${kb.name}" and all its documents?`)) return;
    await fetchJson(`/api/kbs/${kb.id}`, { method: "DELETE" }).catch(() => null);
    setOpenKb(null);
    loadKbs();
  }

  if (openKb) {
    return (
      <div className="flex-1 overflow-y-auto px-8 py-6">
        <div className="max-w-3xl mx-auto w-full">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <button
                onClick={() => {
                  setOpenKb(null);
                  setUploadError(null);
                }}
                className="w-8 h-8 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-500 transition-colors"
              >
                <i className="fa-solid fa-arrow-left text-xs"></i>
              </button>
              <div>
                <h2 className="text-lg font-bold text-slate-800 tracking-tight">{openKb.name}</h2>
                <p className="text-[10px] text-slate-400">{documents.length} document{documents.length === 1 ? "" : "s"}</p>
              </div>
            </div>
            <button
              onClick={() => deleteKb(openKb)}
              className="flex items-center space-x-2 px-3 py-2 rounded-xl border border-rose-200 text-rose-500 hover:bg-rose-50 text-xs font-medium transition-colors"
            >
              <i className="fa-solid fa-trash text-[10px]"></i>
              <span>Delete KB</span>
            </button>
          </div>

          {/* Add content */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 mb-6 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-700">Add documents</p>
              <input
                ref={fileRef}
                type="file"
                accept={ACCEPTED}
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) uploadFile(openKb, file);
                  e.target.value = "";
                }}
              />
              <button
                onClick={() => fileRef.current?.click()}
                className="flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-xl text-xs font-medium shadow-sm shadow-indigo-500/20 transition-colors"
              >
                <i className="fa-solid fa-upload text-[10px]"></i>
                <span>Upload file</span>
              </button>
            </div>
            {uploadError && (
              <div className="flex items-start space-x-2 bg-rose-50 border border-rose-200 text-rose-600 rounded-xl px-3 py-2 text-xs">
                <i className="fa-solid fa-triangle-exclamation text-[10px] mt-0.5"></i>
                <span>{uploadError}</span>
              </div>
            )}
            <div className="border-t border-slate-100 pt-3 space-y-2">
              <input
                value={pasteName}
                onChange={(e) => setPasteName(e.target.value)}
                placeholder="Name (optional)"
                className="w-full bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2 text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
              <textarea
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="…or paste raw text here"
                rows={4}
                className="w-full bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2 text-xs text-slate-700 placeholder-slate-400 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
              <button
                onClick={() => pasteInto(openKb)}
                disabled={!pasteText.trim()}
                className="flex items-center space-x-2 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-medium transition-colors disabled:opacity-40"
              >
                <i className="fa-solid fa-clipboard text-[10px]"></i>
                <span>Add pasted text</span>
              </button>
            </div>
          </div>

          {/* Documents */}
          <div className="space-y-2">
            {documents.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-8 text-center">
                <p className="text-xs text-slate-400">No documents yet — upload a file or paste text above.</p>
              </div>
            ) : (
              documents.map((doc) => (
                <div key={doc.id} className="bg-white rounded-2xl shadow-sm border border-slate-200/80 px-4 py-3 flex items-center justify-between">
                  <div className="flex items-center space-x-3 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 shrink-0">
                      <i className={`fa-solid ${doc.kind === "file" ? "fa-file-lines" : "fa-clipboard"} text-xs`}></i>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-700 truncate">{doc.name}</p>
                      {doc.error && <p className="text-[10px] text-rose-500 truncate">{doc.error}</p>}
                    </div>
                  </div>
                  <div className="flex items-center space-x-2 shrink-0">
                    <StatusBadge doc={doc} />
                    <button
                      onClick={() => deleteDocument(openKb, doc)}
                      className="w-7 h-7 rounded-lg hover:bg-rose-50 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-colors"
                    >
                      <i className="fa-solid fa-trash text-[10px]"></i>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-8 py-6">
      <div className="max-w-3xl mx-auto w-full">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-bold text-slate-800 tracking-tight">Library</h2>
            <p className="text-[10px] text-slate-400">Knowledge bases power grounded answers in Chat</p>
          </div>
          <button
            onClick={() => setCreating(true)}
            className="flex items-center space-x-2 bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 rounded-xl text-xs font-medium shadow-sm shadow-slate-900/10 transition-all"
          >
            <i className="fa-solid fa-plus text-[10px]"></i>
            <span>New Knowledge Base</span>
          </button>
        </div>

        {creating && (
          <div className="bg-white rounded-2xl shadow-sm border border-indigo-200 p-4 mb-4 flex items-center space-x-2">
            <input
              autoFocus
              value={newKbName}
              onChange={(e) => setNewKbName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && createKb()}
              placeholder="Knowledge base name…"
              className="flex-1 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2 text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
            <button onClick={createKb} disabled={!newKbName.trim()} className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white px-3 py-2 rounded-xl text-xs font-medium transition-colors">
              Create
            </button>
            <button onClick={() => setCreating(false)} className="px-2 py-2 text-slate-400 hover:text-slate-600 text-xs">
              Cancel
            </button>
          </div>
        )}

        {kbs.length === 0 ? (
          <button
            onClick={() => setCreating(true)}
            className="w-full bg-white rounded-2xl border border-dashed border-slate-200 p-10 text-center hover:border-indigo-300 transition-colors"
          >
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-500 flex items-center justify-center mx-auto mb-3">
              <i className="fa-solid fa-book-bookmark text-sm"></i>
            </div>
            <p className="text-xs font-semibold text-slate-600">Create your first knowledge base</p>
            <p className="text-[10px] text-slate-400 mt-1">Upload .md or .txt files, or paste text</p>
          </button>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {kbs.map((kb) => (
              <button
                key={kb.id}
                onClick={() => {
                  setOpenKb(kb);
                  setUploadError(null);
                  setDocuments([]);
                  loadDocuments(kb);
                }}
                className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 text-left hover:border-indigo-300 hover:shadow-md transition-all"
              >
                <div className="flex items-center space-x-3">
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-500 flex items-center justify-center shrink-0">
                    <i className="fa-solid fa-book-bookmark text-xs"></i>
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-700 truncate">{kb.name}</p>
                    <p className="text-[10px] text-slate-400">
                      {kb.document_count} document{kb.document_count === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
