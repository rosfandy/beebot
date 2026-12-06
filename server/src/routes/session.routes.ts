import type { Request, Response } from "express";
import { Router } from "express";
import { db } from "../db";
import { deleteSession, getSessionMessages, listSessions } from "../services/session.service";

export async function list(req: Request, res: Response): Promise<void> {
  res.json(await listSessions(db));
}

export async function messages(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const session = await db.chatSession.findUnique({ where: { id }, select: { kbId: true } });
  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  res.json({ kb_id: session.kbId, messages: await getSessionMessages(db, id) });
}

export async function remove(req: Request, res: Response): Promise<void> {
  await deleteSession(db, Number(req.params.id));
  res.json({ ok: true });
}

const router = Router();
router.get("/", list);
router.get("/:id/messages", messages);
router.delete("/:id", remove);
export default router;
