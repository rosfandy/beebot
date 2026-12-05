import { FormEvent, useState } from "react";
import type { User } from "../types";

export default function Register({ onRegister, onGoToLogin }: { onRegister: (user: User) => void; onGoToLogin: () => void }) {
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const form = e.currentTarget;
    const { name, email, password } = Object.fromEntries(new FormData(form)) as Record<string, string>;
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed");
        return;
      }
      onRegister(data.user as User);
    } catch {
      setError("Could not reach the server");
    }
  }

  return (
    <div className="bg-[#eef2f6] min-h-screen flex items-center justify-center p-6 font-sans">
      <div className="w-full max-w-sm mx-auto">
        <div className="text-center mb-6">
          <a className="inline-flex items-center space-x-2.5 group" href="#">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
              <i className="fa-solid fa-wand-magic-sparkles text-sm"></i>
            </div>
            <span className="font-bold text-slate-800 text-lg tracking-tight">BeeBot</span>
          </a>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-7">
          <div className="mb-5 text-center">
            <h1 className="text-lg font-bold text-slate-800 tracking-tight mb-1">Create your account</h1>
            <p className="text-xs text-slate-500">Sign up to start chatting with BeeBot</p>
          </div>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700" htmlFor="name">Full name</label>
              <input className="w-full bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2.5 text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all" id="name" name="name" placeholder="Judha Maygustya" required minLength={2} />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700" htmlFor="email">Email address</label>
              <input className="w-full bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2.5 text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all" id="email" name="email" placeholder="name@example.com" required type="email" />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700" htmlFor="password">Password</label>
              <input className="w-full bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2.5 text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all" id="password" name="password" placeholder="••••••••" required minLength={6} />
            </div>
            <button className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shadow-md shadow-indigo-500/20 active:scale-[0.98] transition-all flex items-center justify-center space-x-2" type="submit">
              <span>Create Account</span>
              <i className="fa-solid fa-arrow-right text-[10px]"></i>
            </button>
            {error && (
              <p className="text-xs text-rose-600 text-center">{error}</p>
            )}
          </form>
        </div>

        <p className="text-center mt-5 text-xs text-slate-500">
          Already have an account?
          <button className="text-indigo-600 font-medium hover:underline ml-1" onClick={onGoToLogin} type="button">Sign in</button>
        </p>
      </div>
    </div>
  );
}
