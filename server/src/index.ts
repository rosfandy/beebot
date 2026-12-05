import express from "express";
import healthRoutes from "./routes/health.routes";
import chatRoutes from "./routes/chat.routes";

const app = express();
app.use(express.json());

app.use("/api/health", healthRoutes);
app.use("/api/chat", chatRoutes);

// Loopback-only: the API is unauthenticated by design (single local user)
app.listen(3001, "127.0.0.1", () => console.log("Server on http://127.0.0.1:3001"));
