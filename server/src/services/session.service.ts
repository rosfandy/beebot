import type { Db } from "../db";

// Chat sessions: persisted conversations listed in the sidebar.
// The title is auto-derived from the first user message.

export async function createSession(database: Db, kbId: number, firstMessage: string) {
  return database.chatSession.create({
    data: { title: firstMessage.trim().slice(0, 60), kbId },
  });
}

export async function addMessage(database: Db, sessionId: number, role: "user" | "assistant", content: string) {
  await database.chatMessage.create({ data: { sessionId, role, content } });
}

export async function listSessions(database: Db) {
  const rows = await database.chatSession.findMany({ orderBy: { id: "desc" } });
  return rows.map((r) => ({ id: r.id, title: r.title, kb_id: r.kbId, created_at: r.createdAt }));
}

export async function getSessionMessages(database: Db, sessionId: number) {
  const rows = await database.chatMessage.findMany({ where: { sessionId }, orderBy: { id: "asc" } });
  return rows.map((r) => ({ id: r.id, role: r.role as "user" | "assistant", content: r.content }));
}

export async function deleteSession(database: Db, sessionId: number) {
  await database.chatSession.delete({ where: { id: sessionId } });
}
