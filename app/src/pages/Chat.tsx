import { useState } from "react";

export default function Chat() {
  const [message, setMessage] = useState("");

  return (
    <>
      {/* Top bar */}
      <div className="h-16 px-8 flex items-center justify-between z-10">
        <div className="flex items-center space-x-2 bg-white px-3.5 py-1.5 rounded-xl shadow-sm border border-slate-200/60 cursor-pointer hover:border-slate-300 transition-all">
          <span className="w-2 h-2 rounded-full bg-indigo-600"></span>
          <span className="text-xs font-semibold text-slate-700">iBeeBot 4o</span>
          <i className="fa-solid fa-chevron-down text-[10px] text-slate-400 ml-1"></i>
        </div>
        <button className="flex items-center space-x-2 bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 rounded-xl text-xs font-medium shadow-sm shadow-slate-900/10 transition-all">
          <i className="fa-solid fa-plus text-[10px]"></i>
          <span>New Chat</span>
        </button>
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
          Good Morning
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
    </>
  );
}
