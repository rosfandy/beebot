import type { ReactNode } from "react";
import type { Screen } from "../types";

const NAV: { icon: string; label: string; screen: Screen }[] = [
  { icon: "fa-house", label: "Chat", screen: "chat" },
  { icon: "fa-book-bookmark", label: "Library", screen: "library" },
  { icon: "fa-gear", label: "Settings", screen: "settings" },
];

export default function Shell({
  screen,
  onNavigate,
  sidebar,
  children,
}: {
  screen: Screen;
  onNavigate: (s: Screen) => void;
  sidebar?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="h-screen w-full bg-[#f8fafc] flex flex-col overflow-hidden relative font-sans">
      <div className="flex-1 flex overflow-hidden">
        <aside className="w-72 bg-white border-r border-slate-100 flex flex-col justify-between select-none">
          <div className="p-5 flex flex-col flex-1 overflow-y-auto">
            <div className="flex items-center space-x-2.5 mb-6">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
                <i className="fa-solid fa-wand-magic-sparkles text-sm"></i>
              </div>
              <span className="font-bold text-slate-800 text-lg tracking-tight">BeeBot</span>
            </div>

            <div className="relative mb-6">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-slate-400">
                <i className="fa-solid fa-magnifying-glass text-xs"></i>
              </span>
              <input className="w-full bg-slate-50 border border-slate-200/80 rounded-xl pl-9 pr-8 py-2 text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all" placeholder="Search..." type="text" />
              <span className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-slate-400 text-xs">⌘K</span>
            </div>

            <nav className="space-y-1">
              {NAV.map((item) => (
                <button
                  key={item.label}
                  onClick={() => onNavigate(item.screen)}
                  className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl font-medium text-xs transition-colors ${
                    screen === item.screen
                      ? "bg-indigo-50/80 text-indigo-600"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <i className={`fa-solid ${item.icon} text-sm w-5 ${screen === item.screen ? "" : "text-slate-400"}`}></i>
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>

            {sidebar && (
              <div className="mt-6 pt-4 border-t border-slate-100 flex-1 min-h-0 flex flex-col">{sidebar}</div>
            )}
          </div>

          <div className="p-4 border-t border-slate-100 bg-white">
            <div className="flex items-center space-x-3 p-2">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-white">
                <i className="fa-solid fa-lock text-xs"></i>
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-slate-800">Local mode</span>
                <span className="text-[10px] text-slate-400">Your docs stay on this machine</span>
              </div>
            </div>
          </div>
        </aside>

        <main className="flex-1 flex flex-col bg-[#f8fafc] relative overflow-hidden">{children}</main>
      </div>
    </div>
  );
}
