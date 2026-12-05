import { useState } from "react";
import type { Screen } from "./types";
import Shell from "./components/Shell";
import Chat from "./pages/Chat";
import Library from "./pages/Library";
import Settings from "./pages/Settings";

export default function App() {
  const [screen, setScreen] = useState<Screen>("chat");

  return (
    <Shell screen={screen} onNavigate={setScreen}>
      {screen === "chat" && <Chat onGoToLibrary={() => setScreen("library")} />}
      {screen === "library" && <Library />}
      {screen === "settings" && <Settings />}
    </Shell>
  );
}
