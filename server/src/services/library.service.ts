import type { Db } from "../db";

export interface Kb {
  id: number;
  name: string;
  created_at: string;
  document_count: number;
}

export interface DocumentRow {
  id: number;
  kb_id: number;
  name: string;
  kind: "file" | "text";
  status: "processing" | "ready" | "failed";
  error: string | null;
  source_url?: string | null;
  created_at: string;
}

const kbInclude = { _count: { select: { documents: true } } } as const;

function toKb(row: { id: number; name: string; createdAt: Date; _count: { documents: number } }): Kb {
  return { id: row.id, name: row.name, created_at: row.createdAt.toISOString(), document_count: row._count.documents };
}

function toDoc(row: {
  id: number;
  kbId: number;
  name: string;
  kind: string;
  status: string;
  error: string | null;
  sourceUrl: string | null;
  createdAt: Date;
}): DocumentRow {
  return {
    id: row.id,
    kb_id: row.kbId,
    name: row.name,
    kind: row.kind as DocumentRow["kind"],
    status: row.status as DocumentRow["status"],
    error: row.error,
    source_url: row.sourceUrl,
    created_at: row.createdAt.toISOString(),
  };
}

export async function createKb(database: Db, name: string): Promise<Kb> {
  if (!name || !name.trim()) throw new Error("Knowledge base name is required");
  const kb = await database.kb.create({ data: { name: name.trim() }, include: kbInclude });
  return toKb(kb);
}

export async function getKb(database: Db, id: number): Promise<Kb> {
  const kb = await database.kb.findUnique({ where: { id }, include: kbInclude });
  if (!kb) throw new Error("Knowledge base not found");
  return toKb(kb);
}

export async function listKbs(database: Db): Promise<Kb[]> {
  const rows = await database.kb.findMany({ orderBy: [{ createdAt: "desc" }, { id: "desc" }], include: kbInclude });
  return rows.map(toKb);
}

export async function deleteKb(database: Db, id: number): Promise<void> {
  await getKb(database, id); // 404 if missing
  await database.kb.delete({ where: { id } }); // relation cascade removes documents and chunks
}

export async function listDocuments(database: Db, kbId: number): Promise<DocumentRow[]> {
  await getKb(database, kbId); // 404 if missing
  const rows = await database.document.findMany({ where: { kbId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
  return rows.map(toDoc);
}

export async function deleteDocument(database: Db, id: number): Promise<void> {
  const doc = await database.document.findUnique({ where: { id }, select: { id: true } });
  if (!doc) throw new Error("Document not found");
  await database.document.delete({ where: { id } }); // relation cascade removes chunks
}
