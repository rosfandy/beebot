import express from "express";
import { loadEnvFile } from "node:process";

try {
  loadEnvFile(); // .env is optional — local mode works without it
} catch {
  /* no .env */
}
import healthRoutes from "./routes/health.routes";
import chatRoutes from "./routes/chat.routes";
import libraryRoutes, { documentsRouter } from "./routes/library.routes";
import settingsRoutes from "./routes/settings.routes";

const app = express();
app.use(express.json({ limit: "25mb" })); // paste-text docs can be large; file path allows 20MB

app.use("/api/health", healthRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/kbs", libraryRoutes);
app.use("/api/documents", documentsRouter);
app.use("/api/settings", settingsRoutes);

// Loopback-only: the API is unauthenticated by design (single local user)
app.listen(3001, "127.0.0.1", () => console.log("Server on http://127.0.0.1:3001"));
