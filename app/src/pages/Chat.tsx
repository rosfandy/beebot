import { useState } from "react";
import type { User } from "../types";

const AVATAR =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuD7NyT5fDegwunm0A_JiJi1_iDJMG-4vWaenlaIK15zWSEGAILeDFY1JhK4KaEMU17ErZ3g5eG_0wLmc4kXerUutoY5qvHQO2Mj3dQfLLWLgDtzGQ7LFvOxXNMsFmMIKuT9pPqT8SNCb7AI15aA_WU9wYmIY6ALRbTRemB3EpOUxsrPEgP1JXwzA4QLC9uxG8lbjAidYyKaxxHhO9AehzkZgF5r2h1Uz2puwvnUH8SX";

interface NavItem {
  icon: string;
  label: string;
  active?: boolean;
}

const NAV: NavItem[] = [
  { icon: "fa-house", label: "Home", active: true },
  { icon: "fa-compass", label: "Explore" },
  { icon: "fa-book-bookmark", label: "Library" },
  { icon: "fa-clock-rotate-left", label: "History" },
];

const HISTORY: Record<string, string[]> = {
  Tomorrow: [
    "What's something you've learne...",
    "If you could teleport anywhere...",
    "What's one goal you want to ac...",
  ],
  "7 Days Ago": [
    "Ask me anything weird or rand...",
    "How are you feeling today, real...",
    "What's one habit you wish you...",
  ],
};

export default function Chat({ user }: { user: User }) {
  const [message, setMessage] = useState("");
  const name = user.name || "Judha";

  return (
    <div className="h-screen w-full bg-[#f8fafc] flex flex-col overflow-hidden relative font-sans">
        <div className="flex-1 flex overflow-hidden">
          {/* Sidebar */}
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

              <nav className="space-y-1 mb-8">
                {NAV.map((item) => (
                  <a
                    key={item.label}
                    className={`flex items-center space-x-3 px-3 py-2.5 rounded-xl font-medium text-xs transition-colors ${
                      item.active
                        ? "bg-indigo-50/80 text-indigo-600"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                    href="#"
                  >
                    <i className={`fa-solid ${item.icon} text-sm w-5 ${item.active ? "" : "text-slate-400"}`}></i>
                    <span>{item.label}</span>
                  </a>
                ))}
              </nav>

              <div className="space-y-6">
                {Object.entries(HISTORY).map(([group, items]) => (
                  <div key={group}>
                    <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2 px-3">{group}</p>
                    <div className="space-y-1">
                      {items.map((title) => (
                        <a key={title} className="block px-3 py-2 rounded-lg text-xs text-slate-600 hover:bg-slate-50 truncate transition-colors" href="#">
                          {title}
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 bg-white">
              <div className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 cursor-pointer transition-colors">
                <div className="flex items-center space-x-3">
                  <img alt={name} className="w-8 h-8 rounded-full object-cover border border-slate-200" src={AVATAR} />
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-slate-800">{name}</span>
                    <span className="text-[10px] text-slate-400">{user.email || "judha.design@gmail.com"}</span>
                  </div>
                </div>
                <i className="fa-solid fa-chevron-up text-slate-400 text-[10px]"></i>
              </div>
            </div>
          </aside>

          {/* Main chat area */}
          <main className="flex-1 flex flex-col bg-[#f8fafc] relative overflow-hidden">
            <div className="h-16 px-8 flex items-center justify-between z-10">
              <div className="flex items-center space-x-2 bg-white px-3.5 py-1.5 rounded-xl shadow-sm border border-slate-200/60 cursor-pointer hover:border-slate-300 transition-all">
                <span className="w-2 h-2 rounded-full bg-indigo-600"></span>
                <span className="text-xs font-semibold text-slate-700">iBeeBot 4o</span>
                <i className="fa-solid fa-chevron-down text-[10px] text-slate-400 ml-1"></i>
              </div>
              <div className="flex items-center space-x-3">
                <button className="flex items-center space-x-2 bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 rounded-xl text-xs font-medium shadow-sm shadow-slate-900/10 transition-all">
                  <i className="fa-solid fa-plus text-[10px]"></i>
                  <span>New Chat</span>
                </button>
                <div className="w-8 h-8 rounded-full bg-slate-200 overflow-hidden border border-slate-300 cursor-pointer">
                  <img alt="Profile" className="w-full h-full object-cover" src={AVATAR} />
                </div>
              </div>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center px-4 pb-12 max-w-2xl mx-auto w-full text-center z-10">
              {/* 3D sphere graphic */}
              <div className="mb-6 relative">
                <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-blue-400 via-indigo-300 to-purple-400 blur-md absolute inset-0 opacity-70 animate-pulse"></div>
                <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-cyan-200 via-indigo-400 to-purple-500 shadow-inner flex items-center justify-center relative overflow-hidden border border-white/40">
                  <div className="absolute top-1 left-2 w-5 h-3 bg-white/60 rounded-full blur-[1px] rotate-[-20deg]"></div>
                </div>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-slate-800 tracking-tight mb-8">
                Good Morning, {name}
                <br />
                <span className="text-indigo-600">How Can I Assist You Today?</span>
              </h1>

              <div className="w-full bg-white rounded-2xl shadow-sm border border-slate-200/80 p-3.5 text-left flex flex-col justify-between space-y-4 focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500 transition-all">
                <textarea
                  className="w-full border-0 focus:ring-0 p-0 text-xs text-slate-700 placeholder-slate-400 resize-none bg-transparent"
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Initiate a query or send a command to the AI..."
                  rows={2}
                  value={message}
                />
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <div className="flex items-center space-x-1.5 sm:space-x-2">
                    <button className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-600 transition-colors">
                      <i className="fa-solid fa-paperclip text-xs"></i>
                    </button>
                    <button className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-medium transition-colors">
                      <i className="fa-regular fa-lightbulb text-amber-500 text-xs"></i>
                      <span>Reasoning</span>
                    </button>
                    <button className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-medium transition-colors">
                      <i className="fa-regular fa-image text-indigo-500 text-xs"></i>
                      <span>Create Image</span>
                    </button>
                    <button className="hidden sm:flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-medium transition-colors">
                      <i className="fa-solid fa-book-open text-violet-500 text-xs"></i>
                      <span>Deep Research</span>
                    </button>
                  </div>
                  <button className="w-8 h-8 rounded-xl bg-indigo-600 hover:bg-indigo-700 flex items-center justify-center text-white shadow-md shadow-indigo-500/20 transition-colors">
                    <i className="fa-solid fa-arrow-up text-xs"></i>
                  </button>
                </div>
              </div>
            </div>
          </main>
        </div>
    </div>
  );
}
