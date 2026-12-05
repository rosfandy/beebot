import { useState } from "react";
import type { User } from "./types";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Chat from "./pages/Chat";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [page, setPage] = useState<"login" | "register">("login");

  if (user) return <Chat user={user} />;
  if (page === "register") return <Register onRegister={setUser} onGoToLogin={() => setPage("login")} />;
  return <Login onLogin={setUser} onGoToRegister={() => setPage("register")} />;
}
