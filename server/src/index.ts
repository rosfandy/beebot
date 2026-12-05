import express from "express";
import healthRoutes from "./routes/health.routes";
import authRoutes from "./routes/auth.routes";
import chatRoutes from "./routes/chat.routes";

const app = express();
app.use(express.json());

app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/chat", chatRoutes);

app.listen(3001, () => console.log("Server on http://localhost:3001"));
