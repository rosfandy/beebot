import { useCallback, useEffect, useState } from "react";
import SessionList from "./components/SessionList";
import Shell from "./components/Shell";
import Chat from "./pages/Chat";
import Library from "./pages/Library";
import Settings from "./pages/Settings";
import { fetchJson } from "./lib/api";
import type { Screen, Session } from "./types";

// Each sidebar menu owns a real URL path, kept in sync with history state
const PATHS: Record<Screen, string> = { chat: "/", library: "/library", settings: "/settings" };

function screenForPath(path: string): Screen {
  if (path.startsWith("/library")) return "library";
  if (path.startsWith("/settings")) return "settings";
  return "chat";
}

export default function App() {
  const [screen, setScreen] = useState<Screen>(() => screenForPath(window.location.pathname));  const [sessions, setSessions] = useState<Session[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);

  const navigate = (s: Screen) => {
    window.history.pushState(null, "", PATHS[s]);
    setScreen(s);
  };

  const refreshSessions = useCallback(() => {
    fetchJson<Session[]>("/api/sessions").then(setSessions).catch(() => setSessions([]));
  }, []);

  useEffect(() => {
    refreshSessions();
  }, [refreshSessions]);

  // Persisted switch: selecting a sidebar session loads it in Chat; null = fresh chat
  const selectSession = (id: number | null) => {
    setActiveSessionId(id);
    if (screen !== "chat") navigate("chat");
  };

  const deleteSession = async (id: number) => {
    try {
      await fetchJson(`/api/sessions/${id}`, { method: "DELETE" });
    } catch {
      /* leave the list as-is on failure */
    }
    if (activeSessionId === id) setActiveSessionId(null);
    refreshSessions();
  };

  return (
    <Shell
      screen={screen}
      onNavigate={navigate}
      sidebar={(query) => (
        <SessionList
          sessions={sessions}
          query={query}
          activeId={activeSessionId}
          onSelect={selectSession}
          onDelete={deleteSession}
        />
      )}
    >
      {screen === "chat" && (
        <Chat
          onGoToLibrary={() => navigate("library")}
          sessionId={activeSessionId}
          onSessionChange={(id) => {
            setActiveSessionId(id);
            if (id !== null) refreshSessions(); // a new session was just created
          }}
        />
      )}
      {screen === "library" && <Library />}
      {screen === "settings" && <Settings />}
    </Shell>
  );
}
