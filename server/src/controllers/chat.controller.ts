import type { Request, Response } from "express";
import { db } from "../db";
import { answerQuestion } from "../services/chat.service";

export async function sendMessage(req: Request, res: Response): Promise<void> {
  const { kbId, message, sessionId } = req.body ?? {};
  if (!kbId || typeof message !== "string" || !message.trim()) {
    res.status(400).json({ error: "kbId and message are required" });
    return;
  }

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });

  try {
    for await (const evt of answerQuestion(db, {
      kbId: Number(kbId),
      message,
      sessionId: sessionId ? Number(sessionId) : null,
    })) {
      if (res.destroyed) break; // client went away — stop generating
      res.write(`event: ${evt.event}\ndata: ${JSON.stringify(evt.data)}\n\n`);
    }
  } catch {
    // generator catches its own errors; this guards header-write failures
  }
  res.end();
}
