import { useEffect, useRef, useState } from "react";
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
  sidebar?: (query: string) => ReactNode;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  // ⌘K / Ctrl+K focuses the search box, like the hint says
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCollapsed(false);
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="h-screen w-full bg-[#f8fafc] flex flex-col overflow-hidden relative font-sans">
      <div className="flex-1 flex overflow-hidden">
        <aside
          className={`${collapsed ? "w-[68px]" : "w-72"} bg-white border-r border-slate-100 flex flex-col justify-between select-none transition-[width] duration-200`}
        >
          <div className={`${collapsed ? "p-3 items-center" : "p-5"} flex flex-col flex-1 overflow-y-auto overflow-x-hidden`}>
            <div className={`flex items-center ${collapsed ? "flex-col space-y-2" : "space-x-2.5"} mb-6`}>
              <div className={`flex items-center ${collapsed ? "justify-center" : "flex-1 space-x-2.5"} min-w-0`}>
                <div className="w-9 h-9 flex items-center justify-center shrink-0">
                  <svg width="30" height="30" viewBox="0 -3 150 150" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M136.331 130.878C136.331 130.878 81.7562 118.926 79.9312 118.356L79.8125 118.332L79.8187 118.32C68.4312 114.702 59.7688 105.498 57.15 94.116L55.9125 99.24C54.3188 107.622 46.7 114 37.5 114C27.1438 114 18.75 105.942 18.75 96C18.75 87.888 24.3813 81.108 32.0688 78.858L59.75 72.618C59.925 72.27 60.0625 71.904 60.25 71.568C58.9563 71.838 57.625 72 56.25 72C48.1 72 38.15 66.078 37.6 54.924C28.1 46.344 19.925 45 12.5 45V36C20.45 36 29.75 37.314 40.05 45.09C41.3375 42.936 43.05 41.064 45.125 39.588C37.5312 31.056 37.5 18.894 37.5 12.24L46.875 12V12.24C46.875 21.198 47.5937 30.96 55.0062 36.12C55.425 36.096 55.825 36 56.25 36C66.6062 36 75 44.058 75 54C75 55.32 74.8313 56.598 74.55 57.84C74.9063 57.66 75.2875 57.528 75.6437 57.36L82.15 30.762C84.5 23.394 91.5563 18 100 18C110.356 18 118.75 26.058 118.75 36C118.75 44.382 112.756 51.36 104.681 53.364L98.0062 54.858C110.594 57.522 120.606 66.738 123.85 78.654L136.331 130.878Z" fill="#FBC02D"/>
                  <path opacity="0.5" d="M112.5 125.64L130.869 108.006L133.344 118.356L123.288 128.01C119.988 127.29 116.3 126.474 112.5 125.64ZM97.8688 122.406L127.506 93.954L125.031 83.604L87.1125 120.006C90.1125 120.684 93.8 121.506 97.8688 122.406ZM73.6938 115.614L120.394 70.782C118.819 68.124 116.906 65.7 114.656 63.564L66.15 110.13C68.375 112.284 70.9313 114.102 73.6938 115.614ZM55.0063 36.12C47.5938 30.96 46.875 21.204 46.875 12.24V12L37.5 12.24C37.5 18.9 37.5313 31.056 45.125 39.588C47.925 37.59 51.3125 36.36 55.0063 36.12ZM37.5 54C37.5 50.742 38.475 47.724 40.05 45.09C29.75 37.314 20.45 36 12.5 36V45C19.925 45 28.1 46.344 37.6 54.924C37.5875 54.606 37.5 54.33 37.5 54Z" fill="#000000"/>
                  <path opacity="0.4" d="M55.9125 99.228C54.3188 107.622 46.7 114 37.5 114C27.1438 114 18.75 105.942 18.75 96C18.75 87.888 24.3813 81.108 32.0688 78.858L62.5 72L55.9125 99.228ZM118.75 36C118.75 26.058 110.356 18 100 18C91.5563 18 84.5 23.394 82.15 30.762L75 60L104.681 53.364C112.756 51.36 118.75 44.382 118.75 36Z" fill="white"/>
                </svg>
                </div>
                {!collapsed && <span className="font-bold text-slate-800 text-lg tracking-tight">BeeBot</span>}
              </div>
              <button
                onClick={() => setCollapsed((c) => !c)}
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-50 transition-colors shrink-0"
              >
                <i className={`fa-solid ${collapsed ? "fa-angles-right" : "fa-angles-left"} text-xs`}></i>
              </button>
            </div>

            {!collapsed && (
              <div className="relative mb-6">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-slate-400">
                  <i className="fa-solid fa-magnifying-glass text-xs"></i>
                </span>
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200/80 rounded-xl pl-9 pr-8 py-2 text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                  placeholder="Search sessions..."
                  type="text"
                />
                <span className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-slate-400 text-xs">⌘K</span>
              </div>
            )}

            <nav className={`space-y-1 ${collapsed ? "w-full flex flex-col items-center" : ""}`}>
              {NAV.map((item) => (
                <button
                  key={item.label}
                  onClick={() => onNavigate(item.screen)}
                  title={collapsed ? item.label : undefined}
                  className={`flex items-center ${collapsed ? "w-10 justify-center" : "w-full space-x-3 px-3"} py-2.5 rounded-xl font-medium text-xs transition-colors ${
                    screen === item.screen
                      ? "bg-indigo-50/80 text-indigo-600"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <i className={`fa-solid ${item.icon} text-sm w-5 ${screen === item.screen ? "" : "text-slate-400"}`}></i>
                  {!collapsed && <span>{item.label}</span>}
                </button>
              ))}
            </nav>

            {!collapsed && sidebar && (
              <div className="mt-6 pt-4 border-t border-slate-100 flex-1 min-h-0 flex flex-col">{sidebar(query)}</div>
            )}
          </div>

          {/* Local-mode badge at the bottom; the collapse toggle now sits beside the title */}
          <div className={`border-t border-slate-100 bg-white ${collapsed ? "p-2 flex flex-col items-center" : "p-4"}`}>
            {!collapsed && (
              <div className="flex items-center space-x-3 p-2">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-white">
                  <i className="fa-solid fa-lock text-xs"></i>
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-slate-800">Local mode</span>
                  <span className="text-[10px] text-slate-400">Your docs stay on this machine</span>
                </div>
              </div>
            )}
          </div>
        </aside>

        <main className="flex-1 flex flex-col bg-[#f8fafc] relative overflow-hidden">{children}</main>
      </div>
    </div>
  );
}
