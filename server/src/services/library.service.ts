import type { Database } from "better-sqlite3";
import type { db as appDb } from "../db";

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
  created_at: string;
}

export function createKb(database: Database | typeof appDb, name: string): Kb {
  if (!name || !name.trim()) throw new Error("Knowledge base name is required");
  const { lastInsertRowid } = database
    .prepare("INSERT INTO kbs (name) VALUES (?)")
    .run(name.trim());
  return getKb(database, Number(lastInsertRowid));
}

export function getKb(database: Database | typeof appDb, id: number): Kb {
  const row = database
    .prepare(
      `SELECT k.id, k.name, k.created_at,
              (SELECT COUNT(*) FROM documents d WHERE d.kb_id = k.id) AS document_count
       FROM kbs k WHERE k.id = ?`
    )
    .get(id) as Kb | undefined;
  if (!row) throw new Error("Knowledge base not found");
  return row;
}

export function listKbs(database: Database | typeof appDb): Kb[] {
  return database
    .prepare(
      `SELECT k.id, k.name, k.created_at,
              (SELECT COUNT(*) FROM documents d WHERE d.kb_id = k.id) AS document_count
       FROM kbs k ORDER BY k.created_at DESC, k.id DESC`
    )
    .all() as Kb[];
}

export function deleteKb(database: Database | typeof appDb, id: number): void {
  getKb(database, id); // 404 if missing
  const tx = database.transaction((kbId: number) => {
    // vec0 is a virtual table — FK cascade doesn't reach it, delete explicitly
    database.prepare("DELETE FROM chunk_vecs WHERE kb_id = ?").run(kbId);
    database.prepare("DELETE FROM chunks WHERE kb_id = ?").run(kbId);
    database.prepare("DELETE FROM documents WHERE kb_id = ?").run(kbId);
    database.prepare("DELETE FROM kbs WHERE id = ?").run(kbId);
  });
  tx(id);
}

export function listDocuments(database: Database | typeof appDb, kbId: number): DocumentRow[] {
  getKb(database, kbId); // 404 if missing
  return database
    .prepare("SELECT * FROM documents WHERE kb_id = ? ORDER BY created_at DESC, id DESC")
    .all(kbId) as DocumentRow[];
}

export function deleteDocument(database: Database | typeof appDb, id: number): void {
  const row = database.prepare("SELECT id FROM documents WHERE id = ?").get(id) as
    | { id: number }
    | undefined;
  if (!row) throw new Error("Document not found");
  const tx = database.transaction((docId: number) => {
    // chunk_vecs rows are keyed by rowid = chunks.id
    database
      .prepare("DELETE FROM chunk_vecs WHERE rowid IN (SELECT id FROM chunks WHERE doc_id = ?)")
      .run(docId);
    database.prepare("DELETE FROM documents WHERE id = ?").run(docId); // FK cascades chunks
  });
  tx(id);
}
