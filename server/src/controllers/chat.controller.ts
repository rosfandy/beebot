import { Request, Response } from "express";
import * as chatService from "../services/chat.service";

export async function sendMessage(req: Request, res: Response): Promise<void> {
  try {
    const { message } = req.body ?? {};
    const reply = await chatService.sendMessage(message);
    res.json({ reply });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
}
