import type { Session } from "../types";

// ChatGPT-style session list under the sidebar nav
export default function SessionList({
  sessions,
  activeId,
  onSelect,
  onDelete,
}: {
  sessions: Session[];
  activeId: number | null;
  onSelect: (id: number) => void;
  onDelete: (id: number) => void;
}) {
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide px-3 mb-2">Sessions</span>
      <div className="flex-1 overflow-y-auto space-y-0.5 pr-1">
        {sessions.map((s) => (
          <div
            key={s.id}
            className={`group flex items-center rounded-xl text-xs transition-colors ${
              s.id === activeId ? "bg-indigo-50/80 text-indigo-600" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <button onClick={() => onSelect(s.id)} className="flex-1 text-left px-3 py-2 truncate" title={s.title}>
              {s.title}
            </button>
            <button
              onClick={() => onDelete(s.id)}
              className="opacity-0 group-hover:opacity-100 px-2.5 py-2 text-slate-400 hover:text-rose-500 transition-all"
              title="Delete session"
            >
              <i className="fa-solid fa-trash-can text-[10px]"></i>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
