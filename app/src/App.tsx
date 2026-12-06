import { useEffect, useState } from "react";
import Shell from "./components/Shell";
import Chat from "./pages/Chat";
import Library from "./pages/Library";
import Settings from "./pages/Settings";
import type { Screen } from "./types";

// Each sidebar menu owns a real URL path, kept in sync with history state
const PATHS: Record<Screen, string> = { chat: "/", library: "/library", settings: "/settings" };

function screenForPath(path: string): Screen {
  if (path.startsWith("/library")) return "library";
  if (path.startsWith("/settings")) return "settings";
  return "chat";
}

export default function App() {
  const [screen, setScreen] = useState<Screen>(() => screenForPath(window.location.pathname));

  const navigate = (s: Screen) => {
    window.history.pushState(null, "", PATHS[s]);
    setScreen(s);
  };

  useEffect(() => {
    const onPop = () => setScreen(screenForPath(window.location.pathname));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  return (
    <Shell screen={screen} onNavigate={navigate}>
      {screen === "chat" && <Chat onGoToLibrary={() => navigate("library")} />}
      {screen === "library" && <Library />}
      {screen === "settings" && <Settings />}
    </Shell>
  );
}
